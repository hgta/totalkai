import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityTopicView } from '@/lib/community-queries'

const mocks = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  topics: [] as CommunityTopicView[],
  publishedTopic: null as CommunityTopicView | null,
  authorTopic: null as CommunityTopicView | null,
  followers: 0,
  following: false,
  listFilters: [] as Array<{ dimensionId?: string; kind?: string }>,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useActionState: () => [{ status: 'idle' as const }, () => {}, false] as const }
})
vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  notFound: mocks.notFound,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SITE_URL: 'https://totalk.ai' }) }))
vi.mock('@/lib/community-auth', () => ({ getCurrentUser: async () => mocks.user }))
vi.mock('@/lib/community-queries', () => ({
  listPublishedTopics: async (_db: unknown, filters: { dimensionId?: string; kind?: string } = {}) => {
    mocks.listFilters.push(filters)
    return mocks.topics
  },
  getPublishedTopic: async () => mocks.publishedTopic,
  getTopicForAuthor: async () => mocks.authorTopic,
  countTopicFollowers: async () => mocks.followers,
  isFollowing: async () => mocks.following,
}))
vi.mock('@/app/(community)/interaction-actions', () => ({
  createTopicAction: vi.fn(),
  deleteTopicAction: vi.fn(),
  toggleFollowAction: vi.fn(),
}))

import CommunityPage from '@/app/community/page'
import CommunityTopicPage from '@/app/community/[id]/page'
import NewCommunityTopicPage from '@/app/community/new/page'

const ALICE: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

function topic(overrides: Partial<CommunityTopicView> = {}): CommunityTopicView {
  return {
    id: 't1',
    kind: 'topic',
    title: '决策质量维度怎么对比',
    body: '想讨论一下各助手在决策质量上的差异。',
    dimensionId: 'decision-quality',
    relatedContentId: null,
    status: 'published',
    createdAt: Date.UTC(2026, 11, 27, 1, 30),
    updatedAt: Date.UTC(2026, 11, 27, 1, 30),
    author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
    relatedContent: null,
    ...overrides,
  }
}

describe('/community 社区页面', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.topics = []
    mocks.publishedTopic = null
    mocks.authorTopic = null
    mocks.followers = 0
    mocks.following = false
    mocks.listFilters = []
    mocks.redirect.mockClear()
    mocks.notFound.mockClear()
  })

  it('未登录访客只读浏览已发布话题，发帖入口引导登录', async () => {
    mocks.topics = [topic()]
    const html = renderToStaticMarkup(
      await CommunityPage({ searchParams: Promise.resolve({}) }),
    )
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('登录后发帖')
    expect(html).toContain('href="/login"')
    expect(html).toContain('决策质量')
    expect(mocks.listFilters[0]).toEqual({ dimensionId: undefined, kind: undefined })
  })

  it('已登录用户看到发起话题入口，筛选参数仅接受合法维度与类型', async () => {
    mocks.user = ALICE
    const html = renderToStaticMarkup(
      await CommunityPage({
        searchParams: Promise.resolve({ dimension: 'decision-quality', kind: 'question' }),
      }),
    )
    expect(html).toContain('href="/community/new"')
    expect(html).toContain('发起话题')
    expect(mocks.listFilters[0]).toEqual({ dimensionId: 'decision-quality', kind: 'question' })
    expect(html).toContain('href="/community?kind=question"')
    expect(html).toContain('href="/community?dimension=decision-quality"')

    await CommunityPage({ searchParams: Promise.resolve({ dimension: 'not-a-dimension', kind: 'bogus' }) })
    expect(mocks.listFilters[1]).toEqual({ dimensionId: undefined, kind: undefined })
  })

  it('空列表展示空态', async () => {
    const html = renderToStaticMarkup(await CommunityPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('还没有公开话题')
  })

  it('/community/new 未登录重定向 /login，已登录渲染发帖表单', async () => {
    await expect(NewCommunityTopicPage()).rejects.toThrow('NEXT_REDIRECT:/login')
    expect(mocks.redirect).toHaveBeenCalledWith('/login')

    mocks.user = ALICE
    const html = renderToStaticMarkup(await NewCommunityTopicPage())
    expect(html).toContain('for="topic-title"')
    expect(html).toContain('for="topic-body"')
    expect(html).toContain('for="topic-dimension"')
    expect(html).toContain('name="kind"')
    expect(html).toContain('提交审核')
    expect(html).not.toContain('TODO')
  })

  it('话题详情展示已发布内容、维度链接与关注计数', async () => {
    mocks.user = ALICE
    mocks.publishedTopic = topic({
      relatedContent: { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', href: '/wiki/entry' },
    })
    mocks.following = true
    mocks.followers = 3
    const html = renderToStaticMarkup(
      await CommunityTopicPage({ params: Promise.resolve({ id: 't1' }) }),
    )
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('已关注 3')
    expect(html).toContain('href="/wiki/entry"')
    expect(html).toContain('公开词条')
    expect(html).toContain('分享这篇内容')
    expect(html).toContain('https://totalk.ai/community/t1')
    expect(html).toContain('删除话题')
  })

  it('作者访问本人 in-review 话题可见待审提示，他人待审或 hidden 返回 404', async () => {
    mocks.user = ALICE
    mocks.authorTopic = topic({ status: 'in-review' })
    const ownHtml = renderToStaticMarkup(
      await CommunityTopicPage({ params: Promise.resolve({ id: 't1' }) }),
    )
    expect(ownHtml).toContain('审核中')
    expect(ownHtml).toContain('删除话题')
    expect(ownHtml).not.toContain('已关注')

    mocks.user = null
    mocks.publishedTopic = null
    await expect(
      CommunityTopicPage({ params: Promise.resolve({ id: 't2' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND')
    expect(mocks.notFound).toHaveBeenCalledTimes(1)
  })
})
