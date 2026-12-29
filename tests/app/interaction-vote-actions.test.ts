import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import { getCommunityVoteAggregates, getUserVotes } from '@/lib/community-queries'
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
  INTERACTION_GENERIC_ERROR,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import { clearVoteAction, submitVoteAction } from '@/app/(community)/interaction-actions'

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
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'draft-ai', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

describe('众测投票与撤销 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录投票返回请先登录且不写库', async () => {
    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 }))
      .toMatchObject({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(await clearVoteAction({ assistantId: 'a1', dimId: 'decision-quality' }))
      .toMatchObject({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
  })

  it('非法分数/维度与草稿助手被拒绝且返回通用文案', async () => {
    login('u1')
    for (const score of [0, 6, 2.5, '5']) {
      expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score })).ok).toBe(false)
    }
    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'unknown-dim', score: 3 }))
      .toMatchObject({ ok: false, message: INTERACTION_GENERIC_ERROR })
    expect(await clearVoteAction({ assistantId: 'a1', dimId: 'unknown-dim' }))
      .toMatchObject({ ok: false, message: INTERACTION_GENERIC_ERROR })
    const draft = await submitVoteAction({ assistantId: 'a2', dimId: 'decision-quality', score: 5 })
    expect(draft).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(draft.message).not.toContain('草稿')
    expect(await clearVoteAction({ assistantId: 'a2', dimId: 'decision-quality' }))
      .toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
  })

  it('同一用户同助手同维度可改票不重复计票，可撤销且不触碰 assistant_scores', async () => {
    login('u1')
    expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 3 })).ok).toBe(true)
    expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 5 })).ok).toBe(true)
    login('u2')
    expect((await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 4 })).ok).toBe(true)
    const agg = (await getCommunityVoteAggregates(db, 'a1'))['decision-quality']
    expect(agg).toMatchObject({ count: 2, mean: 4.5, distribution: [0, 0, 0, 1, 1] })
    login('u1')
    expect((await clearVoteAction({ assistantId: 'a1', dimId: 'decision-quality' })).ok).toBe(true)
    expect((await getUserVotes(db, 'u1', 'a1'))['decision-quality']).toBeUndefined()
    expect((await getCommunityVoteAggregates(db, 'a1'))['decision-quality'].count).toBe(1)
    expect(db.select().from(schema.assistantScores).all()).toHaveLength(0)
    expect(state.revalidatePath).toHaveBeenCalledWith('/assistants/helper')
  })

  it('众测投票按用户限流 30 次 / 60 秒', async () => {
    login('u1')
    for (let i = 0; i < 30; i += 1) {
      await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 1 })
    }
    expect(await submitVoteAction({ assistantId: 'a1', dimId: 'decision-quality', score: 5 }))
      .toMatchObject({ ok: false, message: RATE_LIMITED_ERROR })
  })
})
