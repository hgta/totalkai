import { beforeEach, describe, expect, it } from 'vitest'
import {
  checkRateLimit,
  checkSharedModelBudget,
  clientIpFromHeaders,
  RATE_LIMIT_MAX,
  RATE_LIMIT_MAX_KEYS,
  resetRateLimit,
  SHARED_MODEL_BUDGET_MAX,
} from '@/lib/site-agent/rate-limit'

describe('匿名 IP 固定窗口限流', () => {
  beforeEach(() => resetRateLimit())

  it('优先 x-real-ip，其次 XFF 末段，缺省 anonymous', () => {
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' })))
      .toBe('1.2.3.4')
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '5.6.7.8, 9.10.11.12' })))
      .toBe('9.10.11.12')
    expect(clientIpFromHeaders(new Headers())).toBe('anonymous')
  })

  it('拒绝非法或伪造的 IP 请求头，仅接受合法 IPv4/IPv6', () => {
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': 'not-an-ip' }))).toBe('anonymous')
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '999.999.999.999', 'x-forwarded-for': '5.6.7.8' })))
      .toBe('5.6.7.8')
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '1.2.3.4, forged-header' })))
      .toBe('anonymous')
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '::1' }))).toBe('::1')
  })

  it('共享模型全局预算 60 次/60 秒独立于 IP，且随 resetRateLimit 一并重置', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < SHARED_MODEL_BUDGET_MAX; i++) {
      expect(checkSharedModelBudget(now).allowed).toBe(true)
    }
    const blocked = checkSharedModelBudget(now)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)
    expect(checkSharedModelBudget(now + 60_000).allowed).toBe(true)

    resetRateLimit()
    for (let i = 0; i < SHARED_MODEL_BUDGET_MAX; i++) {
      expect(checkSharedModelBudget(now).allowed).toBe(true)
    }
  })

  it('同一 IP 60 秒内第 11 次请求被限流，窗口重置后恢复', () => {
    let now = 1_700_000_000_000
    for (let i = 1; i <= RATE_LIMIT_MAX; i++) {
      expect(checkRateLimit('ip-1', now).allowed).toBe(true)
      now += 1_000
    }
    const blocked = checkRateLimit('ip-1', now)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)
    expect(checkRateLimit('ip-2', now).allowed).toBe(true)
    expect(checkRateLimit('ip-1', now + 60_000).allowed).toBe(true)
  })

  it('键数量达到上限时清理过期键并仍能容纳新 IP', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RATE_LIMIT_MAX_KEYS; i++) {
      checkRateLimit(`old-${i}`, now - 120_000)
    }
    expect(checkRateLimit('new-ip', now).allowed).toBe(true)
  })
})
