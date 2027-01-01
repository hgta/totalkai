export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

export const RATE_LIMIT_MAX = 10
export const RATE_LIMIT_WINDOW_MS = 60_000
export const RATE_LIMIT_MAX_KEYS = 5000

const buckets = new Map<string, { count: number; resetAt: number }>()

export function clientIpFromHeaders(headers: Headers): string {
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) {
    return realIp.slice(0, 64)
  }
  const xff = headers.get('x-forwarded-for')
  if (xff) {
    const tail = xff.split(',').map((part) => part.trim()).filter(Boolean).pop()
    if (tail) {
      return tail.slice(0, 64)
    }
  }
  return 'anonymous'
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
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1, retryAfterSeconds: 60 }
  }
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  if (existing.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0, retryAfterSeconds }
  }
  existing.count += 1
  return { allowed: true, remaining: RATE_LIMIT_MAX - existing.count, retryAfterSeconds }
}

export function resetRateLimit(): void {
  buckets.clear()
}
