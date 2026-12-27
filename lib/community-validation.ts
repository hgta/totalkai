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
  account: z.string().trim().toLowerCase().min(1, '请输入账号').max(EMAIL_MAX_LENGTH, '账号不超过 254 个字符'),
  password: z.string().min(1, '请输入密码').max(PASSWORD_MAX_LENGTH, '密码不超过 128 位'),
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

export const LOGIN_FAILURES_MAX_KEYS = 5000

/**
 * 登录失败限流：进程内 Map，按「客户端标识 + 规范化账号」记录最近失败时间戳。
 * 每次读写时惰性清理窗口外条目，并在 key 数超出上限时淘汰最旧条目，避免随机客户端标识造成内存无界增长。
 * 限制：仅适用于单实例部署；多实例部署时须替换为共享存储（如 SQLite/Redis）。
 */
const LOGIN_FAILURES = new Map<string, number[]>()

export function loginAttemptKey(clientId: string, account: string): string {
  return `${clientId}::${account.trim().toLowerCase()}`
}

/** 清扫所有已完全过期的 key；最新一次失败仍在窗口内时整组保留，单 key 的旧时间戳在读取该 key 时再裁剪。 */
function pruneExpiredFailures(now: number): void {
  for (const [key, hits] of LOGIN_FAILURES) {
    const latest = hits[hits.length - 1]
    if (latest !== undefined && now - latest < LOGIN_WINDOW_MS) {
      continue
    }
    const fresh = hits.filter((t) => now - t < LOGIN_WINDOW_MS)
    if (fresh.length === 0) {
      LOGIN_FAILURES.delete(key)
    } else {
      LOGIN_FAILURES.set(key, fresh)
    }
  }
}

function trimFailures(key: string, hits: number[], now: number): number[] {
  const fresh = hits.filter((t) => now - t < LOGIN_WINDOW_MS)
  if (fresh.length === 0) {
    LOGIN_FAILURES.delete(key)
  } else if (fresh.length !== hits.length) {
    LOGIN_FAILURES.set(key, fresh)
  }
  return fresh
}

function recentFailures(key: string, now: number): number[] {
  pruneExpiredFailures(now)
  return trimFailures(key, LOGIN_FAILURES.get(key) ?? [], now)
}

/** 超出 key 上限时按 Map 插入顺序淘汰最旧条目。 */
function evictOverflow(): void {
  while (LOGIN_FAILURES.size > LOGIN_FAILURES_MAX_KEYS) {
    const oldest = LOGIN_FAILURES.keys().next().value
    if (oldest === undefined) {
      break
    }
    LOGIN_FAILURES.delete(oldest)
  }
}

export function isLoginRateLimited(key: string, now: number = Date.now()): boolean {
  return recentFailures(key, now).length >= LOGIN_MAX_FAILURES
}

export function recordLoginFailure(key: string, now: number = Date.now()): void {
  const hits = recentFailures(key, now)
  hits.push(now)
  LOGIN_FAILURES.set(key, hits)
  evictOverflow()
}

export function clearLoginFailures(key: string): void {
  LOGIN_FAILURES.delete(key)
}

/** 仅供测试读取指定 key 在当前窗口内的失败次数。 */
export function getLoginFailureCountForTests(key: string, now: number = Date.now()): number {
  return recentFailures(key, now).length
}

/** 仅供测试读取当前限流表 key 数量。 */
export function getLoginFailuresSizeForTests(): number {
  return LOGIN_FAILURES.size
}

export function resetLoginFailuresForTests(): void {
  LOGIN_FAILURES.clear()
}
