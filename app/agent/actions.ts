'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { and, eq, isNull, or } from 'drizzle-orm'
import { chatCompletion } from '@/lib/agent/client'
import { decryptApiKey } from '@/lib/agent/crypto'
import { executeHarness } from '@/lib/agent/harness'
import {
  createConnection,
  createRunWithItems,
  deleteOwnedConnection,
  deleteRunForUser,
  deleteSharedConnection,
  getOwnedConnectionRow,
  getReadableConnectionForUser,
  updateConnectionCheck,
  updateSharedConnectionCheck,
} from '@/lib/agent/queries'
import { parseConnectionInput, parseRunInput, type AgentFieldErrors } from '@/lib/agent/validation'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb, type AppDb } from '@/lib/db/client'
import { agentModelConnections, type AgentModelConnectionRow } from '@/lib/db/schema'
import { getEnv } from '@/lib/env'
import type { AgentActionResult, AgentFormState } from './form-state'

const LOGIN_REQUIRED_ERROR = '请先登录后再使用 AI 评测 Agent'
const AGENT_PATH = '/agent'

/** 将 zod 字段错误转换为表单错误字典，剔除空值。 */
function toFieldErrors(errors: AgentFieldErrors): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(errors)) {
    if (value) {
      result[key] = value
    }
  }
  return result
}

function readId(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** 脱敏错误消息：剔除密钥、密文与 Bearer 凭据，防止写库或返回时泄露。 */
function safeErrorMessage(error: unknown, secrets: string[]): string {
  let message = error instanceof Error ? error.message : String(error)
  for (const secret of secrets) {
    if (secret) {
      message = message.split(secret).join('***')
    }
  }
  message = message.replace(/Bearer\s+\S+/gi, '凭据已隐藏')
  return message.trim() || '操作失败，请稍后重试'
}

/** 管理员会话校验，仅用于平台共享连接的创建、测试与删除。 */
async function isAdminSession(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return verifyAdminAction(token, getEnv().SESSION_SECRET)
}

/** 读取可读连接的原始行，仅在服务端用于解密密钥；对外的连接视图始终只含掩码。 */
function getReadableConnectionRow(
  db: AppDb,
  userId: string,
  id: string,
): AgentModelConnectionRow | null {
  return db.select().from(agentModelConnections)
    .where(and(
      eq(agentModelConnections.id, id),
      or(eq(agentModelConnections.ownerUserId, userId), isNull(agentModelConnections.ownerUserId)),
    ))
    .get() ?? null
}

export async function createConnectionAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: LOGIN_REQUIRED_ERROR }
  }
  const parsed = parseConnectionInput({
    name: String(formData.get('name') ?? ''),
    providerType: String(formData.get('providerType') ?? ''),
    baseUrl: String(formData.get('baseUrl') ?? ''),
    modelId: String(formData.get('modelId') ?? ''),
    apiKey: String(formData.get('apiKey') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: '请检查模型连接配置',
      fieldErrors: toFieldErrors(parsed.fieldErrors),
    }
  }
  let ownerUserId: string | null = user.id
  if (formData.get('shared') === 'true' && await isAdminSession()) {
    ownerUserId = null
  }
  try {
    const connection = createConnection(getDb(), {
      ...parsed.data,
      userId: user.id,
      ownerUserId,
    })
    revalidatePath(AGENT_PATH)
    return { status: 'success', message: `连接「${connection.name}」已创建` }
  } catch (error) {
    return { status: 'error', message: safeErrorMessage(error, [parsed.data.apiKey]) }
  }
}

export async function deleteConnectionAction(
  input: { connectionId?: unknown },
): Promise<AgentActionResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const id = readId(input.connectionId)
  if (!id) {
    return { ok: false, message: '连接标识不合法' }
  }
  const db = getDb()
  if (getOwnedConnectionRow(db, user.id, id) && deleteOwnedConnection(db, user.id, id)) {
    revalidatePath(AGENT_PATH)
    return { ok: true, message: '已删除模型连接' }
  }
  const shared = db.select({ id: agentModelConnections.id }).from(agentModelConnections)
    .where(and(eq(agentModelConnections.id, id), isNull(agentModelConnections.ownerUserId)))
    .get()
  if (shared && await isAdminSession() && deleteSharedConnection(db, id)) {
    revalidatePath(AGENT_PATH)
    return { ok: true, message: '已删除平台共享连接' }
  }
  return { ok: false, message: '连接不存在或无权删除' }
}

export async function testConnectionAction(
  input: { connectionId?: unknown },
): Promise<AgentActionResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const id = readId(input.connectionId)
  if (!id) {
    return { ok: false, message: '连接标识不合法' }
  }
  const db = getDb()
  if (!getReadableConnectionForUser(db, user.id, id)) {
    return { ok: false, message: '连接不存在或无权访问' }
  }
  const row = getReadableConnectionRow(db, user.id, id)
  if (!row) {
    return { ok: false, message: '连接不存在或无权访问' }
  }
  // 平台共享连接对普通用户只读：允许测试连通性，但不回写共享行的状态与最后错误。
  const isSharedRow = row.ownerUserId === null
  const isAdmin = isSharedRow ? await isAdminSession() : false
  const recordCheck = (status: 'active' | 'error', lastError: string | null) => {
    if (isSharedRow) {
      if (isAdmin) {
        updateSharedConnectionCheck(db, id, status, lastError)
      }
    } else {
      updateConnectionCheck(db, user.id, id, status, lastError)
    }
  }
  let apiKey: string
  try {
    apiKey = decryptApiKey(row.apiKeyCipher)
  } catch (error) {
    const message = safeErrorMessage(error, [row.apiKeyCipher])
    recordCheck('error', message)
    revalidatePath(AGENT_PATH)
    return { ok: false, message }
  }
  try {
    const result = await chatCompletion({
      baseUrl: row.baseUrl,
      apiKey,
      model: row.modelId,
      prompt: '请回复 OK',
      timeoutMs: 15000,
    })
    recordCheck('active', null)
    revalidatePath(AGENT_PATH)
    return { ok: true, message: `连接正常，耗时 ${result.durationMs} ms` }
  } catch (error) {
    const message = safeErrorMessage(error, [apiKey, row.apiKeyCipher])
    recordCheck('error', message)
    revalidatePath(AGENT_PATH)
    return { ok: false, message }
  }
}

export async function runHarnessAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: LOGIN_REQUIRED_ERROR }
  }
  const connectionId = String(formData.get('connectionId') ?? '')
  const scoringMode = String(formData.get('scoringMode') ?? '')
  const rawCases = String(formData.get('cases') ?? '')
  let parsedCases: unknown
  try {
    parsedCases = JSON.parse(rawCases)
  } catch {
    return {
      status: 'error',
      message: '评测用例 JSON 格式不正确',
      fieldErrors: { cases: '评测用例 JSON 格式不正确' },
    }
  }
  const parsed = parseRunInput({ connectionId, scoringMode, cases: parsedCases })
  if (!parsed.success) {
    return {
      status: 'error',
      message: '请检查评测运行配置',
      fieldErrors: toFieldErrors(parsed.fieldErrors),
    }
  }
  const db = getDb()
  if (!getReadableConnectionForUser(db, user.id, parsed.data.connectionId)) {
    return {
      status: 'error',
      message: '连接不存在或无权访问',
      fieldErrors: { connectionId: '连接不存在或无权访问' },
    }
  }
  const row = getReadableConnectionRow(db, user.id, parsed.data.connectionId)
  if (!row) {
    return {
      status: 'error',
      message: '连接不存在或无权访问',
      fieldErrors: { connectionId: '连接不存在或无权访问' },
    }
  }
  let apiKey: string
  try {
    apiKey = decryptApiKey(row.apiKeyCipher)
  } catch (error) {
    return { status: 'error', message: safeErrorMessage(error, [row.apiKeyCipher]) }
  }
  try {
    const result = await executeHarness({
      connection: { baseUrl: row.baseUrl, apiKey, model: row.modelId, name: row.name },
      scoringMode: parsed.data.scoringMode,
      cases: parsed.data.cases,
    })
    const runId = createRunWithItems(db, {
      userId: user.id,
      connectionId: row.id,
      connectionName: row.name,
      scoringMode: parsed.data.scoringMode,
      result,
    })
    revalidatePath(AGENT_PATH)
    return {
      status: 'success',
      message: `评测完成：共 ${result.total} 条，通过率 ${result.passRate}%`,
      result: {
        runId,
        status: result.status,
        total: result.total,
        completed: result.completed,
        failed: result.failed,
        passRate: result.passRate,
        averageScore: result.averageScore,
        totalDurationMs: result.totalDurationMs,
        totalTokens: result.totalTokens,
      },
    }
  } catch (error) {
    return { status: 'error', message: safeErrorMessage(error, [apiKey, row.apiKeyCipher]) }
  }
}

export async function deleteRunAction(
  input: { runId?: unknown },
): Promise<AgentActionResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: LOGIN_REQUIRED_ERROR }
  }
  const runId = readId(input.runId)
  if (!runId) {
    return { ok: false, message: '运行标识不合法' }
  }
  if (!deleteRunForUser(getDb(), user.id, runId)) {
    return { ok: false, message: '评测记录不存在或无权删除' }
  }
  revalidatePath(AGENT_PATH)
  return { ok: true, message: '已删除评测记录' }
}
