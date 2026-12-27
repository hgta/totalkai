// lib/community-validation.ts
import { z } from 'zod'

export const EMAIL_MAX_LENGTH = 254
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 24
export const NICKNAME_MAX_LENGTH = 24
export const BIO_MAX_LENGTH = 200
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
export const LOGIN_WINDOW_MS = 15 * 60 * 1000
export const LOGIN_MAX_FAILURES = 5

const emailSchema = z.string().trim().toLowerCase().email('邮箱格式不正确').max(EMAIL_MAX_LENGTH)
const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, '用户名需为 3–24 位小写字母、数字或下划线')
const nicknameSchema = z.string().trim().min(1, '昵称不能为空').max(NICKNAME_MAX_LENGTH, '昵称不超过 24 个字符')
const bioSchema = z.string().trim().max(BIO_MAX_LENGTH, '简介不超过 200 个字符')
const passwordSchema = z.string()
  .min(PASSWORD_MIN_LENGTH, '密码至少 8 位')
  .max(PASSWORD_MAX_LENGTH, '密码不超过 128 位')
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), '密码需同时包含字母与数字')

const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  nickname: nicknameSchema,
  password: passwordSchema,
})
const loginSchema = z.object({
  account: z.string().trim().toLowerCase().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type CommunityField = 'email' | 'username' | 'nickname' | 'password' | 'account'
export type CommunityFieldErrors = Partial<Record<CommunityField, string>>

type ParseResult<T> = { success: true; data: T } | { success: false; fieldErrors: CommunityFieldErrors }

function toFieldErrors(issues: z.core.$ZodIssue[]): CommunityFieldErrors {
  const errors: CommunityFieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0] as CommunityField | undefined
    if (field && !errors[field]) {
      errors[field] = issue.message
    }
  }
  return errors
}

export function parseRegisterInput(raw: {
  email?: unknown
  username?: unknown
  nickname?: unknown
  password?: unknown
}): ParseResult<RegisterInput> {
  const parsed = registerSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export function parseLoginInput(raw: { account?: unknown; password?: unknown }): ParseResult<LoginInput> {
  const parsed = loginSchema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

export { bioSchema }

/**
 * 登录失败限流：进程内 Map，按「客户端标识 + 规范化账号」记录最近失败时间戳。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const LOGIN_FAILURES = new Map<string, number[]>()

export function loginAttemptKey(clientId: string, account: string): string {
  return `${clientId}::${account.trim().toLowerCase()}`
}

function recentFailures(key: string, now: number): number[] {
  const hits = (LOGIN_FAILURES.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS)
  if (hits.length === 0) {
    LOGIN_FAILURES.delete(key)
  } else {
    LOGIN_FAILURES.set(key, hits)
  }
  return hits
}

export function isLoginRateLimited(key: string, now: number = Date.now()): boolean {
  return recentFailures(key, now).length >= LOGIN_MAX_FAILURES
}

export function recordLoginFailure(key: string, now: number = Date.now()): void {
  const hits = recentFailures(key, now)
  hits.push(now)
  LOGIN_FAILURES.set(key, hits)
}

export function clearLoginFailures(key: string): void {
  LOGIN_FAILURES.delete(key)
}

export function resetLoginFailuresForTests(): void {
  LOGIN_FAILURES.clear()
}
