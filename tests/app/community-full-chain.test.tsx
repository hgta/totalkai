// tests/app/community-full-chain.test.tsx
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { renderToReadableStream } from 'react-dom/server.edge'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession, getCurrentUser, hashSessionToken } from '@/lib/community-auth'
import { SESSION_COOKIE, signSession } from '@/lib/admin-session'
import { parseCompareIds } from '@/lib/compare'
import { getScoresForAssistant } from '@/lib/queries'
import { resetCommunityRateLimitsForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  cookies: new Map<string, string>(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT:${to}`) }),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const }, () => {}, false] as const,
  }
})
vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/navigation', () => ({
  redirect: state.redirect,
  notFound: state.notFound,
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('@/lib/env', () => ({
  getEnv: () => ({
    DATABASE_PATH: 'data/totalkai.db',
    SITE_URL: 'https://totalk.ai',
    ADMIN_PASSWORD: 'admin-password-123',
    SESSION_SECRET: 'test-admin-secret-at-least-16',
    PORT: 3000,
    NODE_ENV: 'test' as const,
  }),
}))
vi.mock('@/app/(community)/actions', () => ({ logoutAction: async () => {} }))

import RootLayout from '@/app/layout'
import HomePage from '@/app/page'
import CommunityPage from '@/app/community/page'
import CommunityTopicPage from '@/app/community/[id]/page'
import NewCommunityTopicPage from '@/app/community/new/page'
import WikiDetailPage from '@/app/wiki/[slug]/page'
import AssistantDetailPage from '@/app/assistants/[slug]/page'
import ReviewDetailPage from '@/app/reviews/[slug]/page'
import MemberProfilePage from '@/app/members/[username]/page'
import AdminGuardLayout from '@/app/admin/(protected)/layout'
import AdminHomePage from '@/app/admin/(protected)/page'
import { ScoreCard } from '@/components/content/score-card'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { CommunityVotePanel } from '@/components/community/community-vote-panel'
import type { VisualSeries } from '@/lib/visual-data'
import {
  INITIAL_INTERACTION_STATE,
  LOGIN_REQUIRED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import {
  clearVoteAction,
  createCommentAction,
  createTopicAction,
  deleteCommentAction,
  deleteTopicAction,
  editCommentAction,
  submitVoteAction,
  toggleBookmarkAction,
  toggleFollowAction,
  toggleReactionAction,
} from '@/app/(community)/interaction-actions'
import { moderateCommentAction, moderateTopicAction } from '@/app/admin/(protected)/community-actions'
import {
  getCommunityContributionStats,
  getPublishedTopic,
  listCommentThread,
  listPublishedTopics,
} from '@/lib/community-queries'

const SECRET = 'test-admin-secret-at-least-16'
const NOW = 1_700_000_000_000

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    fd.set(key, value)
  }
  return fd
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    {
      id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝',
      passwordHash: 'scrypt$salt1$hash1', avatarSeed: 'u1', bio: '', status: 'active',
      createdAt: NOW, updatedAt: NOW,
    },
    {
      id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃',
      passwordHash: 'scrypt$salt2$hash2', avatarSeed: 'u2', bio: '', status: 'active',
      createdAt: NOW, updatedAt: NOW,
    },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c-wiki', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: NOW, updatedAt: NOW },
    { id: 'c-draft', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: NOW, updatedAt: NOW },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: NOW, updatedAt: NOW },
    { id: 'a-draft', type: 'assistant_profile', slug: 'hidden-helper', title: '草稿助手', status: 'draft', createdAt: NOW, updatedAt: NOW },
    { id: 'r1', type: 'review_article', slug: 'review-1', title: '公开评测', status: 'published', createdAt: NOW, updatedAt: NOW },
  ]).run()
  db.insert(schema.wikiEntries).values([
    { contentId: 'c-wiki', dimension: 'decision-quality', term: '决策质量', body: '公开词条正文' },
    { contentId: 'c-draft', dimension: 'decision-quality', term: '草稿术语', body: '草稿词条正文' },
  ]).run()
  db.insert(schema.assistantProfiles).values([
    { contentId: 'a1', vendor: '甲厂商', capability: '购物助手' },
    { contentId: 'a-draft', vendor: '乙厂商' },
  ]).run()
  db.insert(schema.assistantScores).values([
    { id: 's1', assistantId: 'a1', dimId: 'decision-quality', score: 91, evidence: '官方实测' },
  ]).run()
  db.insert(schema.reviewArticles).values([
    { contentId: 'r1', body: '公开评测正文', relatedAssistants: ['helper'], relatedDimensions: ['decision-quality'] },
  ]).run()
}

function login(userId: string): string {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
  return token
}

function loginAdmin() {
  state.cookies.set(SESSION_COOKIE, signSession(SECRET, Date.now()))
}

/** 使用 React 19 流式 SSR 渲染含异步 Server Component 的完整页面树。 */
async function htmlOf(node: React.ReactNode): Promise<string> {
  const stream = await renderToReadableStream(node)
  return new Response(stream).text()
}

async function rendered(children: React.ReactNode): Promise<string> {
  return htmlOf(await RootLayout({ children }))
}

async function officialOutputs(db: ReturnType<typeof freshDb>) {
  const scores = await getScoresForAssistant(db, 'a1')
  const series: VisualSeries[] = [
    { label: '公开助手', scores: Object.fromEntries(scores.map((s) => [s.dimId, s.score])) },
  ]
  return {
    scores,
    rows: db.select().from(schema.assistantScores).all(),
    scoreCard: await htmlOf(<ScoreCard scores={scores} demo={false} />),
    scoreMatrix: await htmlOf(<ScoreMatrix series={series} preview={false} />),
    compare: parseCompareIds('helper', ['helper']),
    assistantPage: await htmlOf(await AssistantDetailPage({ params: Promise.resolve({ slug: 'helper' }) })),
  }
}

describe('社区页面链路与权限回归', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    state.redirect.mockClear()
    state.notFound.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录访客只读：详情页见登录引导，发帖重定向 /login，写操作返回请先登录', async () => {
    const wikiHtml = await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) }))
    const assistantHtml = await rendered(await AssistantDetailPage({ params: Promise.resolve({ slug: 'helper' }) }))
    const reviewHtml = await rendered(await ReviewDetailPage({ params: Promise.resolve({ slug: 'review-1' }) }))

    db.insert(schema.communityTopics).values({
      id: 'tp-pub', userId: 'u1', kind: 'topic', title: '公开话题', body: '公开正文',
      status: 'published', createdAt: NOW, updatedAt: NOW,
    }).run()
    const topicHtml = await rendered(await CommunityTopicPage({ params: Promise.resolve({ id: 'tp-pub' }) }))

    for (const html of [wikiHtml, assistantHtml, reviewHtml, topicHtml]) {
      expect(html).toContain('href="/login"')
      expect(html).toContain('登录')
    }
    for (const html of [wikiHtml, assistantHtml, reviewHtml]) {
      expect(html).toContain('登录后发表评论')
    }
    expect(assistantHtml).toContain('社区众测 · 非官方评分')
    expect(topicHtml).not.toContain('删除话题')
    expect(topicHtml).toContain('登录后关注')
    expect(topicHtml).not.toContain('已关注')

    await expect(NewCommunityTopicPage()).rejects.toThrow('NEXT_REDIRECT:/login')
    expect(state.redirect).toHaveBeenCalledWith('/login')

    expect(await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c-wiki', body: '匿名评论' })))
      .toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await createTopicAction(INITIAL_INTERACTION_STATE, form({ kind: 'topic', title: '匿名话题', body: '匿名正文' })))
      .toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    expect(await toggleReactionAction({ targetType: 'content', targetId: 'c-wiki', kind: 'useful' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await toggleBookmarkAction({ contentId: 'c-wiki' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await clearVoteAction({ assistantId: 'a1', dimId: 'decision-quality' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '匿名编辑' })))
      .toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    expect(await deleteCommentAction({ commentId: 'cm1' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await deleteTopicAction({ topicId: 'tp-pub' }))
      .toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })

    expect(db.select().from(schema.communityComments).all()).toHaveLength(0)
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(1)
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('草稿目标拒写且不泄露草稿存在；隐藏与已删除互动不进入公开列表与计数', async () => {
    login('u1')
    db.insert(schema.communityTopics).values([
      { id: 'tp-pub', userId: 'u1', kind: 'topic', title: '已公开话题', body: '公开正文', status: 'published', createdAt: NOW, updatedAt: NOW },
      { id: 'tp-hidden', userId: 'u1', kind: 'topic', title: '已隐藏话题', body: '隐藏正文', status: 'hidden', createdAt: NOW, updatedAt: NOW },
      { id: 'tp-deleted', userId: 'u1', kind: 'topic', title: '已删除话题', body: '删除正文', status: 'deleted', createdAt: NOW, updatedAt: NOW },
    ]).run()
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'c-wiki', userId: 'u1', body: '已公开评论', status: 'published', createdAt: NOW, updatedAt: NOW },
      { id: 'cm-hidden', targetType: 'wiki', targetId: 'c-wiki', userId: 'u1', body: '已隐藏评论', status: 'hidden', createdAt: NOW, updatedAt: NOW },
      { id: 'cm-deleted', targetType: 'wiki', targetId: 'c-wiki', userId: 'u1', body: '已删除评论', status: 'deleted', createdAt: NOW, updatedAt: NOW },
    ]).run()

    expect(await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c-draft', body: '草稿评论' })))
      .toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleReactionAction({ targetType: 'content', targetId: 'c-draft', kind: 'useful' }))
      .toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleBookmarkAction({ contentId: 'c-draft' }))
      .toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleFollowAction({ targetType: 'assistant', targetId: 'a-draft' }))
      .toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleFollowAction({ targetType: 'topic', targetId: 'tp-hidden' }))
      .toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await submitVoteAction({ assistantId: 'a-draft', dimId: 'decision-quality', score: 5 }))
      .toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await createTopicAction(INITIAL_INTERACTION_STATE, form({
      kind: 'topic', title: '关联草稿的话题', body: '关联正文', relatedContentId: 'c-draft',
    }))).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(3)
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(3)
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)

    expect(await getCommunityContributionStats(db, 'u1')).toEqual({ commentCount: 1, topicCount: 1, total: 2 })
    expect((await listPublishedTopics(db)).map((t) => t.id)).toEqual(['tp-pub'])
    expect(await getPublishedTopic(db, 'tp-hidden')).toBeNull()
    expect((await listCommentThread(db, 'wiki', 'c-wiki', 'u2')).map((c) => c.body)).toEqual(['已公开评论'])
    await expect(CommunityTopicPage({ params: Promise.resolve({ id: 'tp-hidden' }) }))
      .rejects.toThrow('NEXT_NOT_FOUND')

    const homeHtml = await rendered(await HomePage())
    const communityHtml = await rendered(await CommunityPage({ searchParams: Promise.resolve({}) }))
    for (const html of [homeHtml, communityHtml]) {
      expect(html).toContain('已公开话题')
      expect(html).not.toContain('已隐藏话题')
      expect(html).not.toContain('已删除话题')
      expect(html).not.toContain('草稿词条')
      expect(html).not.toContain('草稿助手')
    }
    await expect(WikiDetailPage({ params: Promise.resolve({ slug: 'draft' }) })).rejects.toThrow('NEXT_NOT_FOUND')
    await expect(AssistantDetailPage({ params: Promise.resolve({ slug: 'hidden-helper' }) })).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('众测隔离与审核流转闭环：in-review → /admin 通过 → 前台可见 → 隐藏 → 恢复，官方分数不变', async () => {
    const before = await officialOutputs(db)
    expect(before.scoreCard).toContain('91')
    expect(before.assistantPage).toContain('社区众测 · 非官方评分')
    expect(before.assistantPage).not.toContain('4.5')

    login('u1')
    expect(await createCommentAction(INITIAL_INTERACTION_STATE, form({
      targetType: 'wiki', targetId: 'c-wiki', parentId: '', body: '闭环测试评论',
    }))).toMatchObject({ status: 'success' })
    const commentId = db.select().from(schema.communityComments).all()[0].id
    expect(db.select().from(schema.communityComments).all()[0].status).toBe('in-review')

    let topicId = ''
    try {
      await createTopicAction(INITIAL_INTERACTION_STATE, form({
        kind: 'topic', title: '闭环测试话题', body: '闭环测试正文', dimensionId: 'decision-quality',
      }))
    } catch (error) {
      expect(String(error)).toMatch(/^Error: NEXT_REDIRECT:\/community\/[a-f0-9-]+$/)
      topicId = String(error).split('/community/')[1]
    }
    expect(topicId).not.toBe('')
    expect(db.select().from(schema.communityTopics).all()[0]).toMatchObject({ id: topicId, status: 'in-review' })

    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 })).toEqual({ ok: true })
    state.cookies.clear()
    login('u2')
    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 5 })).toEqual({ ok: true })

    const after = await officialOutputs(db)
    expect(after.scoreCard).toBe(before.scoreCard)
    expect(after.scoreMatrix).toBe(before.scoreMatrix)
    expect(after.compare).toEqual(before.compare)
    expect(after.rows).toEqual(before.rows)
    expect(after.scores).toEqual(before.scores)
    expect(after.assistantPage).toContain('91')
    expect(after.assistantPage).toContain('社区众测 · 非官方评分')
    expect(after.scoreCard).not.toContain('社区众测')
    expect(after.scoreMatrix).not.toContain('社区众测')
    const panel = await htmlOf(await CommunityVotePanel({ assistantId: 'a1', user: null }))
    expect(panel).toContain('社区众测 · 非官方评分')
    expect(panel).toContain('4.5')

    const audit = vi.spyOn(console, 'info').mockImplementation(() => {})
    try {
      // 普通登录用户不能审核
      await moderateCommentAction(form({ id: commentId, action: 'approve' }))
      await moderateTopicAction(form({ id: topicId, action: 'approve' }))
      expect(db.select().from(schema.communityComments).all()[0].status).toBe('in-review')
      expect(db.select().from(schema.communityTopics).all()[0].status).toBe('in-review')

      state.cookies.clear()
      loginAdmin()
      await moderateCommentAction(form({ id: commentId, action: 'approve' }))
      await moderateTopicAction(form({ id: topicId, action: 'approve' }))
      expect(audit.mock.calls.filter(([tag]) => tag === '[community-audit]')).toHaveLength(2)
      expect(db.select().from(schema.communityComments).all()[0].status).toBe('published')
      expect(db.select().from(schema.communityTopics).all()[0].status).toBe('published')

      state.cookies.clear()
      let guestWiki = await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) }))
      let guestCommunity = await rendered(await CommunityPage({ searchParams: Promise.resolve({}) }))
      expect(guestWiki).toContain('闭环测试评论')
      expect(guestCommunity).toContain('闭环测试话题')
      expect(await getPublishedTopic(db, topicId)).not.toBeNull()

      loginAdmin()
      await moderateCommentAction(form({ id: commentId, action: 'hide' }))
      await moderateTopicAction(form({ id: topicId, action: 'hide' }))
      state.cookies.clear()
      guestWiki = await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) }))
      guestCommunity = await rendered(await CommunityPage({ searchParams: Promise.resolve({}) }))
      expect(guestWiki).not.toContain('闭环测试评论')
      expect(guestCommunity).not.toContain('闭环测试话题')
      expect(await getPublishedTopic(db, topicId)).toBeNull()

      loginAdmin()
      await moderateCommentAction(form({ id: commentId, action: 'restore' }))
      await moderateTopicAction(form({ id: topicId, action: 'restore' }))
      state.cookies.clear()
      guestWiki = await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) }))
      guestCommunity = await rendered(await CommunityPage({ searchParams: Promise.resolve({}) }))
      expect(guestWiki).toContain('闭环测试评论')
      expect(guestCommunity).toContain('闭环测试话题')

      const finalOfficial = await officialOutputs(db)
      expect(finalOfficial.scoreCard).toBe(before.scoreCard)
      expect(finalOfficial.rows).toEqual(before.rows)
    } finally {
      audit.mockRestore()
    }
  })

  it('公开页面与个人主页 HTML 不含邮箱、password_hash、token_hash，他人不可见私密收藏与关注', async () => {
    const token = login('u1')
    const tokenHash = hashSessionToken(token)
    db.insert(schema.communityTopics).values({
      id: 'tp-pub', userId: 'u1', kind: 'topic', title: '隐私回归公开话题', body: '公开正文',
      status: 'published', createdAt: NOW, updatedAt: NOW,
    }).run()
    expect(await toggleBookmarkAction({ contentId: 'c-wiki' })).toEqual({ ok: true, active: true })
    expect(await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })).toEqual({ ok: true, active: true, count: 1 })

    const pages = [
      await rendered(await HomePage()),
      await rendered(await CommunityPage({ searchParams: Promise.resolve({}) })),
      await rendered(await CommunityTopicPage({ params: Promise.resolve({ id: 'tp-pub' }) })),
      await rendered(await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) })),
      await rendered(await MemberProfilePage({ params: Promise.resolve({ username: 'bob_01' }) })),
      await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) })),
      await rendered(await AssistantDetailPage({ params: Promise.resolve({ slug: 'helper' }) })),
      await rendered(await ReviewDetailPage({ params: Promise.resolve({ slug: 'review-1' }) })),
    ]
    for (const html of pages) {
      expect(html).not.toContain('alice@example.com')
      expect(html).not.toContain('bob@example.com')
      expect(html).not.toContain('scrypt$')
      expect(html).not.toContain(tokenHash)
      expect(html).not.toContain('password_hash')
      expect(html).not.toContain('token_hash')
    }
    const selfHtml = pages[3]
    const otherHtml = pages[4]
    expect(selfHtml).toContain('我的收藏')
    expect(selfHtml).toContain('我的关注')
    expect(selfHtml).toContain('公开词条')
    expect(otherHtml).not.toContain('我的收藏')
    expect(otherHtml).not.toContain('我的关注')
    expect(otherHtml).not.toContain('公开词条')
  })

  it('普通登录用户与管理员双视角隔离：totalk_community 与 totalk_admin 互不通用', async () => {
    const communityToken = login('u1')
    expect(SESSION_COOKIE).toBe('totalk_admin')
    expect(COMMUNITY_SESSION_COOKIE).toBe('totalk_community')
    expect(SESSION_COOKIE).not.toBe(COMMUNITY_SESSION_COOKIE)
    expect(await getCurrentUser()).not.toBeNull()

    const userHtml = await rendered(await CommunityPage({ searchParams: Promise.resolve({}) }))
    expect(userHtml).toContain('发起话题')
    expect(userHtml).toContain('退出登录')
    expect(userHtml).toContain('href="/members/alice_01"')
    await expect(AdminGuardLayout({ children: <div>后台</div> })).rejects.toThrow('NEXT_REDIRECT:/admin/login')

    // 社区 token 不能通过管理员校验
    state.cookies.clear()
    state.cookies.set(SESSION_COOKIE, communityToken)
    await expect(AdminGuardLayout({ children: <div>后台</div> })).rejects.toThrow('NEXT_REDIRECT:/admin/login')
    expect(await getCurrentUser()).toBeNull()

    // 管理员 token 不能通过社区校验
    state.cookies.clear()
    loginAdmin()
    expect(await getCurrentUser()).toBeNull()
    await expect(AdminGuardLayout({ children: <div>后台</div> })).resolves.toBeDefined()
    const adminHtml = await htmlOf(await AdminHomePage())
    expect(adminHtml).toContain('内容审核')
    expect(adminHtml).toContain('社区评论 · 待审')
    expect(adminHtml).toContain('社区话题 · 待审')
    expect(adminHtml).toContain('通过')

    // 两套 Cookie 同时存在时各司其职，无权限放宽
    login('u1')
    expect(await getCurrentUser()).not.toBeNull()
    await expect(AdminGuardLayout({ children: <div>后台</div> })).resolves.toBeDefined()
  })

  it('关键页面在 1280×800 与 375×812 下具备响应式栅格与 min-h-11 热区', async () => {
    login('u1')
    db.insert(schema.communityTopics).values({
      id: 'tp-pub', userId: 'u1', kind: 'topic', title: '视口检查话题', body: '公开正文',
      status: 'published', createdAt: NOW, updatedAt: NOW,
    }).run()
    const pages = [
      await rendered(await HomePage()),
      await rendered(await CommunityPage({ searchParams: Promise.resolve({}) })),
      await rendered(await CommunityTopicPage({ params: Promise.resolve({ id: 'tp-pub' }) })),
      await rendered(await MemberProfilePage({ params: Promise.resolve({ username: 'alice_01' }) })),
      await rendered(await WikiDetailPage({ params: Promise.resolve({ slug: 'entry' }) })),
      await rendered(await AssistantDetailPage({ params: Promise.resolve({ slug: 'helper' }) })),
      await rendered(await ReviewDetailPage({ params: Promise.resolve({ slug: 'review-1' }) })),
    ]
    for (const html of pages) {
      expect(html).toContain('min-h-11')
      expect(html).not.toMatch(/style="[^"]*width:\s*\d{4,}px/)
    }
    expect(pages[0]).toContain('lg:grid-cols-3')
    expect(pages[1]).toContain('flex-wrap')
    expect(pages[4]).toContain('lg:grid-cols-3')
    expect(pages[5]).toContain('lg:grid-cols-3')
    expect(pages[6]).toContain('lg:grid-cols-3')

    loginAdmin()
    const adminHtml = await htmlOf(await AdminHomePage())
    expect(adminHtml).toContain('min-h-11')
    expect(adminHtml).toContain('flex-wrap')
  })
})
