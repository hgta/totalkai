import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'

const mock = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  calls: 0,
  error: null as Error | null,
}))

vi.mock('@/lib/community-auth', () => ({
  getCurrentUser: async () => {
    mock.calls += 1
    if (mock.error) {
      throw mock.error
    }
    return mock.user
  },
}))
vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))
vi.mock('next/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/navigation')>()
  return { ...actual, usePathname: () => '/' }
})

import RootLayout from '@/app/layout'

const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

describe('根布局服务端登录态透传', () => {
  beforeEach(() => {
    mock.user = null
    mock.calls = 0
    mock.error = null
  })

  it('匿名访问透传 null 并显示登录/注册入口', async () => {
    const html = renderToStaticMarkup(await RootLayout({ children: <div>内容</div> }))
    expect(mock.calls).toBe(1)
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="/register"')
    expect(html).toContain('内容')
  })

  it('登录后透传当前用户并显示个人主页入口与登出操作', async () => {
    mock.user = USER
    const html = renderToStaticMarkup(await RootLayout({ children: <div>内容</div> }))
    expect(mock.calls).toBe(1)
    expect(html).toContain('href="/members/alice_01"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('退出登录')
  })

  it('会话读取异常时记录错误并降级为匿名页头，页面内容仍正常渲染', async () => {
    const error = new Error('数据库不可用')
    mock.error = error
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const html = renderToStaticMarkup(await RootLayout({ children: <div>关于页内容</div> }))
      expect(mock.calls).toBe(1)
      expect(html).toContain('href="/login"')
      expect(html).toContain('href="/register"')
      expect(html).not.toContain('href="/members/')
      expect(html).toContain('关于页内容')
      expect(consoleError).toHaveBeenCalled()
      expect(consoleError.mock.calls.some((args) => args.includes(error))).toBe(true)
    } finally {
      consoleError.mockRestore()
    }
  })

  it('Next 控制流异常时原样抛出，不降级匿名也不记录错误', async () => {
    const error = Object.assign(new Error('Dynamic server usage: Route / used `cookies`'), {
      digest: 'DYNAMIC_SERVER_USAGE',
    })
    mock.error = error
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(RootLayout({ children: <div>关于页内容</div> })).rejects.toBe(error)
      expect(mock.calls).toBe(1)
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
    }
  })
})
