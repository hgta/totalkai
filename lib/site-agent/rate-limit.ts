import { isIP } from 'node:net'

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

export const RATE_LIMIT_MAX = 10
export const RATE_LIMIT_WINDOW_MS = 60_000
export const RATE_LIMIT_MAX_KEYS = 5000
export const SHARED_MODEL_BUDGET_MAX = 60
export const SHARED_MODEL_BUDGET_WINDOW_MS = 60_000

const buckets = new Map<string, { count: number; resetAt: number }>()
let sharedModelBucket: { count: number; resetAt: number } | null = null

function validIp(value: string | undefined): string | null {
  const trimmed = value?.trim().slice(0, 64) ?? ''
  return isIP(trimmed) !== 0 ? trimmed : null
}

export function clientIpFromHeaders(headers: Headers): string {
  const realIp = validIp(headers.get('x-real-ip') ?? undefined)
  if (realIp) {
    return realIp
  }
  const xff = headers.get('x-forwarded-for')
  if (xff) {
    const tail = xff.split(',').map((part) => part.trim()).filter(Boolean).pop()
    const ip = validIp(tail)
    if (ip) {
      return ip
    }
  }
  return 'anonymous'
}

function consumeBucket(
  bucket: { count: number; resetAt: number } | undefined,
  now: number,
  max: number,
  windowMs: number,
): { next: { count: number; resetAt: number }; result: RateLimitResult } {
  if (!bucket || bucket.resetAt <= now) {
    return {
      next: { count: 1, resetAt: now + windowMs },
      result: { allowed: true, remaining: max - 1, retryAfterSeconds: Math.ceil(windowMs / 1000) },
    }
  }
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
  if (bucket.count >= max) {
    return { next: bucket, result: { allowed: false, remaining: 0, retryAfterSeconds } }
  }
  bucket.count += 1
  return {
    next: bucket,
    result: { allowed: true, remaining: max - bucket.count, retryAfterSeconds },
  }
}

export function checkRateLimit(key: string, now: number = Date.now()): RateLimitResult {
  if (buckets.size >= RATE_LIMIT_MAX_KEYS) {
    for (const [candidate, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(candidate)
      }
    }
    if (buckets.size >= RATE_LIMIT_MAX_KEYS) {
      const oldest = buckets.keys().next().value
      if (oldest !== undefined) {
        buckets.delete(oldest)
      }
    }
  }
  const { next, result } = consumeBucket(buckets.get(key), now, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS)
  buckets.set(key, next)
  return result
}

/** 共享模型出站调用的全局预算，与 IP、匿名会话 Cookie 完全独立。 */
export function checkSharedModelBudget(now: number = Date.now()): RateLimitResult {
  const { next, result } = consumeBucket(
    sharedModelBucket ?? undefined,
    now,
    SHARED_MODEL_BUDGET_MAX,
    SHARED_MODEL_BUDGET_WINDOW_MS,
  )
  sharedModelBucket = next
  return result
}

export function resetRateLimit(): void {
  buckets.clear()
  sharedModelBucket = null
}
