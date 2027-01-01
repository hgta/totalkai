'use server'

import { isNull } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { chatCompletion } from '@/lib/agent/client'
import { decryptApiKey } from '@/lib/agent/crypto'
import {
  createConnection,
  deleteSharedConnection,
  updateSharedConnectionCheck,
} from '@/lib/agent/queries'
import { parseConnectionInput, type AgentFieldErrors } from '@/lib/agent/validation'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb, type AppDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import { getEnv } from '@/lib/env'
import type { SharedAgentFormState } from './form-state'

const ADMIN_REQUIRED = '仅管理员可配置全站共享模型'
const REVALIDATE_PATHS = ['/admin/agent', '/']

function toFieldErrors(errors: AgentFieldErrors): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(errors)) {
    if (value) {
      result[key] = value
    }
  }
  return result
}

function safeErrorMessage(error: unknown, secrets: string[]): string {
  let message = error instanceof Error ? error.message : String(error)
  for (const secret of secrets) {
    if (secret) {
      message = message.split(secret).join('***')
    }
  }
  return message.replace(/Bearer\s+\S+/gi, '凭据已隐藏').trim() || '操作失败，请稍后重试'
}

async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return verifyAdminAction(token, getEnv().SESSION_SECRET)
}

function revalidateShared() {
  for (const path of REVALIDATE_PATHS) {
    revalidatePath(path)
  }
}

export async function saveSharedModelAction(
  _prev: SharedAgentFormState,
  formData: FormData,
): Promise<SharedAgentFormState> {
  if (!(await isAdmin())) {
    return { status: 'error', message: ADMIN_REQUIRED }
  }
  const parsed = parseConnectionInput({
    name: String(formData.get('name') ?? '全站共享模型'),
    providerType: String(formData.get('providerType') ?? ''),
    baseUrl: String(formData.get('baseUrl') ?? ''),
    modelId: String(formData.get('modelId') ?? ''),
    apiKey: String(formData.get('apiKey') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: '请检查共享模型配置',
      fieldErrors: toFieldErrors(parsed.fieldErrors),
    }
  }
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: '请先登录管理员账号' }
  }
  const db = getDb()
  try {
    const existing = db.select({ id: agentModelConnections.id })
      .from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .all()
    const connection = db.transaction((tx) => {
      const txDb = tx as unknown as AppDb
      for (const row of existing) {
        deleteSharedConnection(txDb, row.id)
      }
      return createConnection(txDb, {
        ...parsed.data,
        userId: user.id,
        ownerUserId: null,
      })
    })
    revalidateShared()
    return {
      status: 'success',
      message: `全站共享模型已保存：${connection.name}（${connection.apiKeyMask}）`,
    }
  } catch (error) {
    return { status: 'error', message: safeErrorMessage(error, [parsed.data.apiKey]) }
  }
}

export async function testSharedModelAction(): Promise<{ ok: boolean; message: string }> {
  if (!(await isAdmin())) {
    return { ok: false, message: ADMIN_REQUIRED }
  }
  const db = getDb()
  const row = db.select().from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  if (!row) {
    return { ok: false, message: '尚未配置全站共享模型' }
  }
  let apiKey: string
  try {
    apiKey = decryptApiKey(row.apiKeyCipher)
  } catch (error) {
    const message = safeErrorMessage(error, [row.apiKeyCipher])
    updateSharedConnectionCheck(db, row.id, 'error', message)
    revalidateShared()
    return { ok: false, message }
  }
  try {
    const result = await chatCompletion({
      baseUrl: row.baseUrl,
      apiKey,
      model: row.modelId,
      prompt: '请回复 OK',
      timeoutMs: 15_000,
    })
    updateSharedConnectionCheck(db, row.id, 'active', null)
    revalidateShared()
    return { ok: true, message: `连接正常，耗时 ${result.durationMs} ms` }
  } catch (error) {
    const message = safeErrorMessage(error, [apiKey, row.apiKeyCipher])
    updateSharedConnectionCheck(db, row.id, 'error', message)
    revalidateShared()
    return { ok: false, message }
  }
}

export async function deleteSharedModelAction(): Promise<{ ok: boolean; message: string }> {
  if (!(await isAdmin())) {
    return { ok: false, message: ADMIN_REQUIRED }
  }
  const db = getDb()
  const row = db.select({ id: agentModelConnections.id })
    .from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  if (!row || !deleteSharedConnection(db, row.id)) {
    return { ok: false, message: '尚未配置全站共享模型' }
  }
  revalidateShared()
  return { ok: true, message: '已移除共享模型，全站 Agent 将以站内确定性模式运行' }
}
