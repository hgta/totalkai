import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  verifySession: vi.fn(() => false),
}))

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-secret' }) }))
vi.mock('@/lib/admin-session', () => ({
  SESSION_COOKIE: 'totalk_admin',
  verifySession: mocks.verifySession,
}))

import AgentPage from '@/app/agent/page'

describe('/agent 收敛重定向', () => {
  it('匿名与普通登录用户重定向首页，不暴露独立模块', async () => {
    mocks.isAdmin = false
    mocks.verifySession.mockReturnValue(false)
    mocks.redirect.mockClear()
    await expect(AgentPage()).rejects.toThrow('NEXT_REDIRECT:/')
    expect(mocks.redirect).toHaveBeenCalledWith('/')
  })

  it('管理员重定向 /admin/agent 以保留连接与 Harness 运行历史', async () => {
    mocks.isAdmin = true
    mocks.verifySession.mockReturnValue(true)
    mocks.redirect.mockClear()
    await expect(AgentPage()).rejects.toThrow('NEXT_REDIRECT:/admin/agent')
    expect(mocks.redirect).toHaveBeenCalledWith('/admin/agent')
  })
})
