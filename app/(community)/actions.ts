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

/** 登录错误与限流共用同一文案，防止账号枚举。 */
export const LOGIN_GENERIC_ERROR = '账号或密码错误'

export interface CommunityFormState {
  status: 'idle' | 'error'
  message?: string
  fieldErrors?: CommunityFieldErrors
  values?: { email?: string; username?: string; nickname?: string; account?: string }
}

export const INITIAL_COMMUNITY_FORM_STATE: CommunityFormState = { status: 'idle' }

async function clientId(): Promise<string> {
  const store = await headers()
  const forwarded = store.get('x-forwarded-for')?.split(',')[0]?.trim()
  return (forwarded || store.get('user-agent')?.trim() || 'local').slice(0, 128)
}

export async function registerAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  'use server'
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
    fieldErrors.email = '该邮箱已注册'
  }
  if (existing.some((row) => row.username === username)) {
    fieldErrors.username = '该用户名已被使用'
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', message: '请检查填写内容', fieldErrors, values }
  }

  const id = randomUUID()
  const now = Date.now()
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

  await setCommunitySessionCookie(createSession(id, { db, now }))
  redirect('/')
}

export async function loginAction(
  _prev: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  'use server'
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
  if (!user || user.status !== 'active' || !(await verifyPassword(String(formData.get('password') ?? ''), user.passwordHash))) {
    recordLoginFailure(key)
    return { status: 'error', message: LOGIN_GENERIC_ERROR, values }
  }

  clearLoginFailures(key)
  await setCommunitySessionCookie(createSession(user.id, { db }))
  return { status: 'idle' }
}

/** 每个写操作重新校验会话，删除服务端会话并清除 Cookie。 */
export async function logoutAction(): Promise<void> {
  'use server'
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
