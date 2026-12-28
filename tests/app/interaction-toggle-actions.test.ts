import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import {
  countAssistantFollowers,
  countTopicFollowers,
  getReactionSummaries,
  isBookmarked,
  isFollowing,
} from '@/lib/community-queries'
import { resetCommunityRateLimitsForTests } from '@/lib/community-validation'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))

import {
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import {
  toggleBookmarkAction,
  toggleFollowAction,
  toggleReactionAction,
} from '@/app/(community)/interaction-actions'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'draft-ai', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.communityComments).values([
    { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'cm-pending', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.communityTopics).values([
    { id: 'tp-pub', userId: 'u2', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'tp-hidden', userId: 'u2', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

describe('反应/收藏/关注切换 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录调用三类切换均返回请先登录且不写库', async () => {
    const reaction = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    const bookmark = await toggleBookmarkAction({ contentId: 'c1' })
    const follow = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(reaction).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(bookmark).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(follow).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
    expect(db.select().from(schema.communityFollows).all()).toHaveLength(0)
  })

  it('反应切换幂等计数先加 1 后减 1，草稿内容与待审评论被拒绝', async () => {
    login('u1')
    const added = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    expect(added).toEqual({ ok: true, active: true, count: 1 })
    expect((await getReactionSummaries(db, 'content', ['c1'])).get('c1')?.useful).toBe(1)
    const removed = await toggleReactionAction({ targetType: 'content', targetId: 'c1', kind: 'useful' })
    expect(removed).toEqual({ ok: true, active: false, count: 0 })
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)

    const commentAdded = await toggleReactionAction({ targetType: 'comment', targetId: 'cm-pub', kind: 'agree' })
    expect(commentAdded).toEqual({ ok: true, active: true, count: 1 })

    expect(await toggleReactionAction({ targetType: 'content', targetId: 'c2', kind: 'useful' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleReactionAction({ targetType: 'comment', targetId: 'cm-pending', kind: 'useful' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
  })

  it('收藏切换写入/取消并过滤草稿内容', async () => {
    login('u1')
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: true, active: true })
    expect(await isBookmarked(db, 'u1', 'c1')).toBe(true)
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: true, active: false })
    expect(await isBookmarked(db, 'u1', 'c1')).toBe(false)
    expect(await toggleBookmarkAction({ contentId: 'c2' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
  })

  it('关注助手/话题切换并返回计数，草稿助手与隐藏话题被拒绝', async () => {
    login('u1')
    const assistantFollowed = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(assistantFollowed).toEqual({ ok: true, active: true, count: 1 })
    expect(await isFollowing(db, 'u1', 'assistant', 'a1')).toBe(true)
    expect(await countAssistantFollowers(db, 'a1')).toBe(1)

    const assistantCanceled = await toggleFollowAction({ targetType: 'assistant', targetId: 'a1' })
    expect(assistantCanceled).toEqual({ ok: true, active: false, count: 0 })

    const topicFollowed = await toggleFollowAction({ targetType: 'topic', targetId: 'tp-pub' })
    expect(topicFollowed).toEqual({ ok: true, active: true, count: 1 })
    expect(await countTopicFollowers(db, 'tp-pub')).toBe(1)
    expect(await toggleFollowAction({ targetType: 'topic', targetId: 'tp-pub' })).toEqual({ ok: true, active: false, count: 0 })

    expect(await toggleFollowAction({ targetType: 'assistant', targetId: 'a2' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await toggleFollowAction({ targetType: 'topic', targetId: 'tp-hidden' })).toEqual({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
  })

  it('切换类动作共享 60 次/60 秒配额，超限返回统一文案', async () => {
    login('u1')
    for (let i = 0; i < 60; i++) {
      const result = await toggleBookmarkAction({ contentId: 'c1' })
      expect(result.ok).toBe(true)
    }
    expect(await toggleBookmarkAction({ contentId: 'c1' })).toEqual({ ok: false, message: RATE_LIMITED_ERROR })
  })
})
