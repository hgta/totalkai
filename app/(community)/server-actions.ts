'use server'

import { randomUUID } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq, or } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { communityUsers } from '@/lib/db/schema'
import {
  COMMUNITY_SESSION_COOKIE,
  createSession,
  getCurrentUser,
  revokeSession,
  setCommunitySessionCookie,
  clearCommunitySessionCookie,
} from '@/lib/community-auth'
import { hashPassword, verifyPassword } from '@/lib/community-password'
import {
  clearLoginFailures,
  isLoginRateLimited,
  loginAttemptKey,
  parseLoginInput,
  parseRegisterInput,
  recordLoginFailure,
  type CommunityFieldErrors,
} from '@/lib/community-validation'
import { LOGIN_GENERIC_ERROR, type CommunityFormState } from './form-state'

/**
 * 固定格式合法的 scrypt 占位哈希（全 0 盐与哈希）。
 * 账号不存在或已禁用时仍执行一次等价 scrypt 校验，避免通过响应耗时枚举账号存在与启用状态。
 */
const DUMMY_PASSWORD_HASH = `scrypt$${'00'.repeat(16)}$${'00'.repeat(64)}`
const EMAIL_TAKEN_ERROR = '该邮箱已注册'
const USERNAME_TAKEN_ERROR = '该用户名已被使用'

/** 仅识别邮箱/用户名唯一约束冲突，其它异常返回 null 交由调用方按原样抛出。 */
function uniqueConflictErrors(error: unknown): CommunityFieldErrors | null {
  if (!(error instanceof Error)) {
    return null
  }
  const code = (error as Error & { code?: unknown }).code
  if (code !== 'SQLITE_CONSTRAINT_UNIQUE') {
    return null
  }
  const fieldErrors: CommunityFieldErrors = {}
  if (error.message.includes('community_users_email_unique') || error.message.includes('community_users.email')) {
    fieldErrors.email = EMAIL_TAKEN_ERROR
  }
  if (error.message.includes('community_users_username_unique') || error.message.includes('community_users.username')) {
    fieldErrors.username = USERNAME_TAKEN_ERROR
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null
}

/**
 * 取反代写入的可信客户端标识：依次优先 x-real-ip、x-forwarded-for 最后一段，否则 'unknown'。
 * 不使用 XFF 首段（客户端可伪造）或 user-agent（可任意轮换）作为限流 key。
 */
async function clientId(): Promise<string> {
  const store = await headers()
  const realIp = store.get('x-real-ip')?.trim()
  if (realIp) {
    return realIp.slice(0, 128)
  }
  const forwarded = store.get('x-forwarded-for')
  const last = forwarded
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .pop()
  return (last || 'unknown').slice(0, 128)
}

export async function registerAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  if (await getCurrentUser()) {
    redirect('/')
  }
  const values = {
    email: String(formData.get('email') ?? ''),
    username: String(formData.get('username') ?? ''),
    nickname: String(formData.get('nickname') ?? ''),
  }
  const parsed = parseRegisterInput({ ...values, password: formData.get('password') })
  if (!parsed.success) {
    return { status: 'error', message: '请检查填写内容', fieldErrors: parsed.fieldErrors, values }
  }

  const db = getDb()
  const { email, username, nickname, password } = parsed.data
  const existing = db
    .select({ email: communityUsers.email, username: communityUsers.username })
    .from(communityUsers)
    .where(or(eq(communityUsers.email, email), eq(communityUsers.username, username)))
    .all()
  const fieldErrors: CommunityFieldErrors = {}
  if (existing.some((row) => row.email === email)) {
    fieldErrors.email = EMAIL_TAKEN_ERROR
  }
  if (existing.some((row) => row.username === username)) {
    fieldErrors.username = USERNAME_TAKEN_ERROR
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', message: '请检查填写内容', fieldErrors, values }
  }

  const id = randomUUID()
  const now = Date.now()
  try {
    db.insert(communityUsers).values({
      id,
      email,
      username,
      nickname,
      passwordHash: await hashPassword(password),
      avatarSeed: id,
      bio: '',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }).run()
  } catch (error) {
    // 查重与写入之间可能被并发注册抢占唯一键，映射为与前置查重一致的字段错误。
    const conflictErrors = uniqueConflictErrors(error)
    if (!conflictErrors) {
      throw error
    }
    return { status: 'error', message: '请检查填写内容', fieldErrors: conflictErrors, values }
  }

  await setCommunitySessionCookie(createSession(id, { db, now }))
  redirect('/')
}

export async function loginAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  if (await getCurrentUser()) {
    redirect('/')
  }
  const account = String(formData.get('account') ?? '')
  const parsed = parseLoginInput({ account, password: formData.get('password') })
  const values = { account }
  if (!parsed.success) {
    return { status: 'error', message: LOGIN_GENERIC_ERROR, fieldErrors: parsed.fieldErrors, values }
  }

  const key = loginAttemptKey(await clientId(), parsed.data.account)
  if (isLoginRateLimited(key)) {
    return { status: 'error', message: LOGIN_GENERIC_ERROR, values }
  }

  const db = getDb()
  const rows = db
    .select()
    .from(communityUsers)
    .where(or(eq(communityUsers.email, parsed.data.account), eq(communityUsers.username, parsed.data.account)))
    .all()
  const user = rows[0]
  const passwordOk = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  )
  if (!user || user.status !== 'active' || !passwordOk) {
    recordLoginFailure(key)
    return { status: 'error', message: LOGIN_GENERIC_ERROR, values }
  }

  clearLoginFailures(key)
  await setCommunitySessionCookie(createSession(user.id, { db }))
  redirect('/')
}

/** 每个写操作重新校验会话，删除服务端会话并清除 Cookie。 */
export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser()
  if (user) {
    const token = (await cookies()).get(COMMUNITY_SESSION_COOKIE)?.value
    if (token) {
      await revokeSession(token, { clearCookie: false })
    }
  }
  await clearCommunitySessionCookie()
  redirect('/')
}
