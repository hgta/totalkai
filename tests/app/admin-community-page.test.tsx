import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityModerationCommentView, CommunityModerationTopicView } from '@/lib/community-queries'

const mocks = vi.hoisted(() => ({
  commentCalls: [] as Array<{ status: string; limit: number }>,
  topicCalls: [] as Array<{ status: string; limit: number }>,
  failCommentStatus: null as string | null,
  moderateCommentAction: vi.fn(),
  moderateTopicAction: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/queries', () => ({ listPendingContent: async () => [] }))
vi.mock('@/app/admin/(protected)/community-actions', () => ({
  moderateCommentAction: mocks.moderateCommentAction,
  moderateTopicAction: mocks.moderateTopicAction,
}))
vi.mock('@/lib/community-queries', () => {
  const author = { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' }
  const createdAt = Date.UTC(2026, 11, 28, 1, 30)
  const comments: Record<string, CommunityModerationCommentView[]> = {
    'in-review': [{
      id: 'cm1', targetType: 'wiki', targetId: 'c1', targetTitle: '公开词条', parentId: null,
      body: '待审评论正文', status: 'in-review', createdAt, updatedAt: createdAt, editedAt: null, author,
    }],
    published: [{
      id: 'cm2', targetType: 'wiki', targetId: 'c1', targetTitle: '公开词条', parentId: null,
      body: '已公开评论正文', status: 'published', createdAt, updatedAt: createdAt, editedAt: null, author,
    }],
    hidden: [{
      id: 'cm3', targetType: 'wiki', targetId: 'c1', targetTitle: '公开词条', parentId: null,
      body: '已隐藏评论正文', status: 'hidden', createdAt, updatedAt: createdAt, editedAt: null, author,
    }],
  }
  const topics: Record<string, CommunityModerationTopicView[]> = {
    'in-review': [{
      id: 'tp1', kind: 'topic', title: '待审话题标题', body: '待审话题正文', dimensionId: null,
      relatedContentId: null, status: 'in-review', createdAt, updatedAt: createdAt, author,
    }],
    published: [{
      id: 'tp2', kind: 'question', title: '已公开话题标题', body: '已公开话题正文', dimensionId: null,
      relatedContentId: null, status: 'published', createdAt, updatedAt: createdAt, author,
    }],
    hidden: [{
      id: 'tp3', kind: 'topic', title: '已隐藏话题标题', body: '已隐藏话题正文', dimensionId: null,
      relatedContentId: null, status: 'hidden', createdAt, updatedAt: createdAt, author,
    }],
  }
  return {
    listCommunityCommentsByStatus: async (_db: unknown, status: 'in-review' | 'published' | 'hidden', limit = 50) => {
      mocks.commentCalls.push({ status, limit })
      if (mocks.failCommentStatus === status) {
        throw new Error('db unavailable')
      }
      return comments[status] ?? []
    },
    listCommunityTopicsByStatus: async (_db: unknown, status: 'in-review' | 'published' | 'hidden', limit = 50) => {
      mocks.topicCalls.push({ status, limit })
      return topics[status] ?? []
    },
  }
})

import AdminHomePage from '@/app/admin/(protected)/page'

describe('/admin 社区审核分区', () => {
  beforeEach(() => {
    mocks.commentCalls = []
    mocks.topicCalls = []
    mocks.failCommentStatus = null
    mocks.moderateCommentAction.mockClear()
    mocks.moderateTopicAction.mockClear()
  })

  it('/admin 同页含社区评论/话题三态分区与对应操作按钮', async () => {
    const html = renderToStaticMarkup(await AdminHomePage())
    expect(html).toContain('内容审核')
    expect(html).toContain('社区评论')
    expect(html).toContain('社区话题')
    expect(html).toContain('待审')
    expect(html).toContain('已公开')
    expect(html).toContain('已隐藏')
    expect(html).toContain('通过')
    expect(html).toContain('隐藏')
    expect(html).toContain('恢复')

    for (const heading of [
      '社区评论 · 待审',
      '社区评论 · 已公开',
      '社区评论 · 已隐藏',
      '社区话题 · 待审',
      '社区话题 · 已公开',
      '社区话题 · 已隐藏',
    ]) {
      expect(html).toMatch(new RegExp(`<h2[^>]*>${heading}</h2>`))
    }

    expect(html).toContain('待审评论正文')
    expect(html).toContain('已隐藏话题标题')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('2026-12-28 09:30')
    expect(html).toContain('href="/wiki/c1"')
    expect(html).toContain('href="/community/tp1"')

    expect(mocks.commentCalls).toEqual([
      { status: 'in-review', limit: 50 },
      { status: 'published', limit: 50 },
      { status: 'hidden', limit: 50 },
    ])
    expect(mocks.topicCalls).toEqual([
      { status: 'in-review', limit: 50 },
      { status: 'published', limit: 50 },
      { status: 'hidden', limit: 50 },
    ])
    expect(html).toContain('name="action" value="approve"')
    expect(html).toContain('name="action" value="hide"')
    expect(html).toContain('name="action" value="restore"')
    expect(html).toContain('name="id" value="cm1"')
    expect(html).toContain('name="id" value="tp3"')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-ring')
  })

  it('单个社区查询异常时降级为空列表，不影响其余分区渲染', async () => {
    mocks.failCommentStatus = 'hidden'
    const html = renderToStaticMarkup(await AdminHomePage())
    expect(html).toContain('社区评论 · 已隐藏')
    expect(html).toContain('社区话题 · 已隐藏')
    expect(html).toContain('已隐藏话题标题')
    expect(html).not.toContain('已隐藏评论正文')
  })
})
