import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'totalk_admin'

/** 会话有效期：12 小时 */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12

export function signSession(secret: string, issuedAt: number = Date.now()): string {
  const payload = Buffer.from(String(issuedAt)).toString('base64url')
  const signature = createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function verifySession(token: string | undefined, secret: string): boolean {
  if (!token) {
    return false
  }
  const [payload, signature] = token.split('.')
  if (!payload || !signature) {
    return false
  }
  const expected = createHmac('sha256', secret).update(payload).digest('base64url')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length) {
    return false
  }
  return timingSafeEqual(a, b)
}

/**
 * Server Action 鉴权守卫：语义化封装 verifySession。
 * Server Action 是独立公开的 POST 端点，页面 Layout 的守卫不覆盖它，
 * 因此每个写操作 Action 入口都必须调用本函数校验会话。
 */
export function verifyAdminAction(token: string | undefined, secret: string): boolean {
  return verifySession(token, secret)
}

export function verifyPassword(input: string, expected: string): boolean {
  const a = Buffer.from(input)
  const b = Buffer.from(expected)
  if (a.length !== b.length) {
    return false
  }
  return timingSafeEqual(a, b)
}
