import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Metadata } from 'next'
import type { CommunityUserView } from '@/lib/community-auth'

const mock = vi.hoisted(() => ({ user: null as CommunityUserView | null }))
const notFound = vi.hoisted(() => vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }))
const mockQueries = vi.hoisted(() => ({
  viewer: null as CommunityUserView | null,
  stats: { commentCount: 0, topicCount: 0, total: 0 },
  bookmarks: vi.fn(async () => [] as unknown[]),
  follows: vi.fn(async () => [] as unknown[]),
}))

vi.mock('@/lib/community-auth', () => ({
  findActiveUserByUsername: async () => mock.user,
  getCurrentUser: async () => mockQueries.viewer,
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/community-queries', () => ({
  getCommunityContributionStats: async () => mockQueries.stats,
  listBookmarksByUser: mockQueries.bookmarks,
  listFollowsByUser: mockQueries.follows,
}))
vi.mock('next/navigation', () => ({ notFound }))

import MemberProfilePage, { generateMetadata } from '@/app/members/[username]/page'

const USER: CommunityUserView = {
  id: 'u1',
  username: 'alice_01',
  nickname: '爱丽丝',
  avatarSeed: 'u1',
  bio: '关注评测方法与幻觉控制',
  createdAt: Date.UTC(2026, 11, 27),
}

describe('/members/[username] 个人主页', () => {
  beforeEach(() => {
    mock.user = USER
    notFound.mockClear()
    mockQueries.viewer = null
    mockQueries.stats = { commentCount: 0, topicCount: 0, total: 0 }
    mockQueries.bookmarks.mockReset().mockResolvedValue([])
    mockQueries.follows.mockReset().mockResolvedValue([])
  })

  it('展示昵称、@username、简介、确定性头像与新成员徽章，不含隐私字段', async () => {
    const html = renderToStaticMarkup(await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }))
    expect(html).toContain('爱丽丝')
    expect(html).toContain('@alice_01')
    expect(html).toContain('关注评测方法与幻觉控制')
    expect(html).toContain('新成员')
    expect(html).toContain('Lv.1')
    expect(html).toContain('role="img"')
    expect(html).toContain('2026-12-27')
    expect(html).not.toContain('alice@example.com')
    expect(html).not.toContain('password_hash')
    expect(html).not.toContain('token_hash')
    expect(html).not.toContain('scrypt$')
  })

  it('注册日期按 Asia/Shanghai 输出，东八区凌晨不偏移到 UTC 前一天', async () => {
    // UTC 2026-12-26 17:30 = 北京时间 2026-12-27 01:30
    mock.user = { ...USER, createdAt: Date.UTC(2026, 11, 26, 17, 30) }
    const earlyMorningHtml = renderToStaticMarkup(
      await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
    )
    expect(earlyMorningHtml).toContain('2026-12-27')
    expect(earlyMorningHtml).not.toContain('2026-12-26')

    // UTC 2026-12-27 16:30 = 北京时间 2026-12-28 00:30
    mock.user = { ...USER, createdAt: Date.UTC(2026, 11, 27, 16, 30) }
    const nextDayHtml = renderToStaticMarkup(
      await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
    )
    expect(nextDayHtml).toContain('2026-12-28')
  })

  it('generateMetadata 使用昵称，未知用户返回不存在标题', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ username: 'alice_01' }) }) as Metadata
    expect(meta.title).toContain('爱丽丝')
    mock.user = null
    const missing = await generateMetadata({ params: Promise.resolve({ username: 'nobody' }) }) as Metadata
    expect(missing.title).toBe('成员不存在')
  })

  it('未知或禁用用户返回 notFound()', async () => {
    mock.user = null
    await expect(MemberProfilePage({ params: Promise.resolve({ username: 'nobody' }) })).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalledTimes(1)
  })

  it('徽章与公开计数来自已发布贡献统计，不含隐私字段', async () => {
    mockQueries.viewer = null
    mockQueries.stats = { commentCount: 3, topicCount: 2, total: 5 }
    const html = renderToStaticMarkup(
      await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
    )
    expect(html).toContain('Lv.3')
    expect(html).toContain('活跃贡献者')
    expect(html).toContain('公开评论 3')
    expect(html).toContain('公开话题 2')
    expect(html).not.toContain('alice@example.com')
    expect(html).not.toContain('password_hash')
    expect(html).not.toContain('token_hash')
  })

  it('他人视角不查询也不渲染收藏与关注列表', async () => {
    mockQueries.viewer = { ...USER, id: 'u2', username: 'bob_01' }
    mockQueries.stats = { commentCount: 1, topicCount: 0, total: 1 }
    const html = renderToStaticMarkup(
      await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
    )
    expect(mockQueries.bookmarks).not.toHaveBeenCalled()
    expect(mockQueries.follows).not.toHaveBeenCalled()
    expect(html).not.toContain('我的收藏')
    expect(html).not.toContain('我的关注')
  })

  it('本人视角查询并展示收藏与关注列表', async () => {
    mockQueries.viewer = USER
    mockQueries.stats = { commentCount: 1, topicCount: 1, total: 2 }
    mockQueries.bookmarks.mockResolvedValueOnce([
      { contentId: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', summary: null, bookmarkedAt: 1 },
    ])
    mockQueries.follows.mockResolvedValueOnce([
      { targetType: 'topic', targetId: 't1', title: '我的话题', href: '/community/t1', followedAt: 1 },
    ])
    const html = renderToStaticMarkup(
      await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) }),
    )
    expect(mockQueries.bookmarks).toHaveBeenCalledTimes(1)
    expect(mockQueries.follows).toHaveBeenCalledTimes(1)
    expect(html).toContain('我的收藏')
    expect(html).toContain('公开词条')
    expect(html).toContain('我的关注')
    expect(html).toContain('href="/community/t1"')
  })
})
