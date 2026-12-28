// tests/app/interaction-comment-actions.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'
import { listCommentThread } from '@/lib/community-queries'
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
  INITIAL_INTERACTION_STATE,
  LOGIN_REQUIRED_ERROR,
  RATE_LIMITED_ERROR,
  TARGET_UNAVAILABLE_ERROR,
} from '@/app/(community)/interaction-state'
import { createCommentAction, deleteCommentAction, editCommentAction } from '@/app/(community)/interaction-actions'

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

describe('评论与楼中回复 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    resetCommunityRateLimitsForTests()
    seed(db)
  })

  it('未登录创建/编辑/删除均返回请先登录且不写库', async () => {
    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '原评论', status: 'published', createdAt: 1, updatedAt: 1,
    }).run()
    const created = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '匿名评论' }))
    expect(created).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    const edited = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '匿名编辑' }))
    expect(edited).toMatchObject({ status: 'error', message: LOGIN_REQUIRED_ERROR })
    const deleted = await deleteCommentAction({ commentId: 'cm1' })
    expect(deleted).toEqual({ ok: false, message: LOGIN_REQUIRED_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(1)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('已登录用户在已发布内容发评论默认 in-review，本人可见待审标记，草稿目标被拒绝', async () => {
    login('u1')
    const result = await createCommentAction(INITIAL_INTERACTION_STATE, form({
      targetType: 'wiki', targetId: 'c1', parentId: '', body: '  第一条评论  ',
    }))
    expect(result.status).toBe('success')
    const rows = db.select().from(schema.communityComments).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '第一条评论', status: 'in-review', parentId: null })
    const thread = await listCommentThread(db, 'wiki', 'c1', 'u1')
    expect(thread[0].pending).toBe(true)
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')

    const draft = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c2', body: '草稿评论' }))
    expect(draft).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(1)
  })

  it('回复仅允许指向同目标顶层公开评论，回复的回复与跨目标均被拒绝', async () => {
    db.insert(schema.communityComments).values([
      { id: 'top', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '顶层', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'reply', targetType: 'wiki', targetId: 'c1', userId: 'u2', parentId: 'top', body: '回复', status: 'published', createdAt: 2, updatedAt: 2 },
      { id: 'top-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '隐藏顶层', status: 'hidden', createdAt: 3, updatedAt: 3 },
    ]).run()
    login('u1')
    const ok = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'top', body: '楼中回复' }))
    expect(ok.status).toBe('success')
    expect(db.select().from(schema.communityComments).all().find((row) => row.body === '楼中回复')?.parentId).toBe('top')

    const nested = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'reply', body: '回复回复' }))
    expect(nested).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    const hidden = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', parentId: 'top-hidden', body: '回复隐藏' }))
    expect(hidden).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
    const cross = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'review_article', targetId: 'c1', parentId: 'top', body: '跨目标' }))
    expect(cross).toMatchObject({ status: 'error', message: TARGET_UNAVAILABLE_ERROR })
  })

  it('输入校验失败不消耗评论配额，3 次成功后第 4 次返回操作过于频繁', async () => {
    login('u1')
    for (let i = 0; i < 4; i++) {
      const invalid = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '   ' }))
      expect(invalid.status).toBe('error')
      expect(invalid.fieldErrors?.body).toBeDefined()
    }
    for (let i = 0; i < 3; i++) {
      const ok = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: `合规评论 ${i}` }))
      expect(ok.status).toBe('success')
    }
    const limited = await createCommentAction(INITIAL_INTERACTION_STATE, form({ targetType: 'wiki', targetId: 'c1', body: '第四条' }))
    expect(limited).toMatchObject({ status: 'error', message: RATE_LIMITED_ERROR })
    expect(db.select().from(schema.communityComments).all()).toHaveLength(3)
  })

  it('本人编辑已公开评论后回到 in-review 并记录 editedAt，他人编辑被拒绝', async () => {
    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '旧内容', status: 'published', editedAt: null, createdAt: 1, updatedAt: 1,
    }).run()
    login('u1')
    const edited = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '  新内容  ' }))
    expect(edited.status).toBe('success')
    const row = db.select().from(schema.communityComments).where(eq(schema.communityComments.id, 'cm1')).all()[0]
    expect(row).toMatchObject({ body: '新内容', status: 'in-review' })
    expect(typeof row.editedAt).toBe('number')
    expect(state.revalidatePath).toHaveBeenCalledWith('/wiki/entry')
    expect(state.revalidatePath).toHaveBeenCalledWith('/members/alice_01')

    state.cookies.clear()
    login('u2')
    const foreign = await editCommentAction(INITIAL_INTERACTION_STATE, form({ commentId: 'cm1', body: '他人修改' }))
    expect(foreign.status).toBe('error')
    expect(db.select().from(schema.communityComments).where(eq(schema.communityComments.id, 'cm1')).all()[0].body).toBe('新内容')
  })

  it('本人删除评论置 deleted；hidden 不可删除；他人不可删除', async () => {
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '公开', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-hidden', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '隐藏', status: 'hidden', createdAt: 2, updatedAt: 2 },
      { id: 'cm-other', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '他人', status: 'published', createdAt: 3, updatedAt: 3 },
      { id: 'cm-pending', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审', status: 'in-review', createdAt: 4, updatedAt: 4 },
    ]).run()
    login('u1')
    expect(await deleteCommentAction({ commentId: 'cm-pub' })).toEqual({ ok: true })
    expect(await deleteCommentAction({ commentId: 'cm-pending' })).toEqual({ ok: true })
    const hidden = await deleteCommentAction({ commentId: 'cm-hidden' })
    expect(hidden.ok).toBe(false)
    const other = await deleteCommentAction({ commentId: 'cm-other' })
    expect(other.ok).toBe(false)
    const statuses = Object.fromEntries(db.select().from(schema.communityComments).all().map((row) => [row.id, row.status]))
    expect(statuses).toEqual({ 'cm-pub': 'deleted', 'cm-hidden': 'hidden', 'cm-other': 'published', 'cm-pending': 'deleted' })
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
  })
})
