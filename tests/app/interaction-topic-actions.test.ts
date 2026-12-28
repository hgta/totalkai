import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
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
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

import {
  INITIAL_INTERACTION_STATE,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import { createTopicAction, deleteTopicAction } from '@/app/(community)/interaction-actions'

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
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
  ]).run()
}

function login(userId: string) {
  const token = createSession(userId, { db: state.db!, now: Date.now() })
  state.cookies.set(COMMUNITY_SESSION_COOKIE, token)
}

const VALID_TOPIC = {
  kind: 'topic',
  title: '决策质量维度怎么对比',
  body: '想讨论一下各助手在决策质量上的差异。',
  dimensionId: 'decision-quality',
  relatedContentId: '',
}

describe('话题与提问 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录创建话题返回请先登录且不写库', async () => {
    const result = await createTopicAction(INITIAL_INTERACTION_STATE, form(VALID_TOPIC))
    expect(result).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('已登录用户创建合规话题默认 in-review 并跳转本人可见详情页', async () => {
    login('u1')
    await expect(
      createTopicAction(INITIAL_INTERACTION_STATE, form(VALID_TOPIC)),
    ).rejects.toThrow('NEXT_REDIRECT:/community/')
    const rows = db.select().from(schema.communityTopics).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      userId: 'u1',
      kind: 'topic',
      title: '决策质量维度怎么对比',
      dimensionId: 'decision-quality',
      relatedContentId: null,
      status: 'in-review',
    })
    expect(state.revalidatePath).toHaveBeenCalledWith('/community')
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
    expect(state.revalidatePath).toHaveBeenCalledWith('/members/alice_01')
  })

  it('话题校验失败返回字段错误并保留填写值', async () => {
    login('u1')
    const result = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, title: '', body: '' }),
    )
    expect(result.status).toBe('error')
    expect(result.fieldErrors?.title).toBeTruthy()
    expect(result.fieldErrors?.body).toBeTruthy()
    expect(result.values?.title).toBe('')
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
  })

  it('话题关联草稿内容被拒绝且不泄露草稿存在', async () => {
    login('u1')
    const result = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, relatedContentId: 'c2' }),
    )
    expect(result).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(result.message).not.toContain('草稿')
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
  })

  it('话题发布按用户限流：10 分钟内超过 2 次返回限流文案', async () => {
    login('u1')
    for (let i = 0; i < 2; i += 1) {
      await expect(
        createTopicAction(INITIAL_INTERACTION_STATE, form({ ...VALID_TOPIC, title: `话题 ${i}` })),
      ).rejects.toThrow('NEXT_REDIRECT:/community/')
    }
    const limited = await createTopicAction(
      INITIAL_INTERACTION_STATE,
      form({ ...VALID_TOPIC, title: '第三条' }),
    )
    expect(limited).toMatchObject({ status: 'error', message: RATE_LIMITED_ERROR })
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(2)
  })

  it('作者可删除本人待审或已公开话题，他人与被隐藏话题删除被拒绝', async () => {
    db.insert(schema.communityTopics).values([
      { id: 't1', userId: 'u1', kind: 'topic', title: '本人待审', body: '正文', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 't2', userId: 'u1', kind: 'question', title: '本人公开', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 't3', userId: 'u1', kind: 'topic', title: '被隐藏', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
      { id: 't4', userId: 'u2', kind: 'topic', title: '他人话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    login('u1')
    expect(await deleteTopicAction({ topicId: 't1' })).toEqual({ ok: true })
    expect(await deleteTopicAction({ topicId: 't2' })).toEqual({ ok: true })
    expect(await deleteTopicAction({ topicId: 't3' })).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    expect(await deleteTopicAction({ topicId: 't4' })).toMatchObject({ ok: false, message: TARGET_UNAVAILABLE_ERROR })
    const rows = db.select().from(schema.communityTopics).all()
    expect(rows.find((row) => row.id === 't1')?.status).toBe('deleted')
    expect(rows.find((row) => row.id === 't2')?.status).toBe('deleted')
    expect(rows.find((row) => row.id === 't3')?.status).toBe('hidden')
    expect(rows.find((row) => row.id === 't4')?.status).toBe('published')
    expect(state.revalidatePath).toHaveBeenCalledWith('/community')
  })
})
