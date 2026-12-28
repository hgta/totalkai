import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { SESSION_COOKIE, signSession } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, createSession } from '@/lib/community-auth'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-admin-secret-at-least-16' }) }))

import { moderateCommentAction, moderateTopicAction } from '@/app/admin/(protected)/community-actions'

const SECRET = 'test-admin-secret-at-least-16'
const NOW = 1_700_000_000_000

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

function getStatus(db: ReturnType<typeof freshDb>, id: string): string {
  const comment = db.select({ status: schema.communityComments.status })
    .from(schema.communityComments).where(eq(schema.communityComments.id, id)).all()[0]
  if (comment) {
    return comment.status
  }
  const topic = db.select({ status: schema.communityTopics.status })
    .from(schema.communityTopics).where(eq(schema.communityTopics.id, id)).all()[0]
  if (topic) {
    return topic.status
  }
  throw new Error(`未知目标: ${id}`)
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', bio: '', status: 'active', createdAt: NOW, updatedAt: NOW },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', bio: '', status: 'active', createdAt: NOW, updatedAt: NOW },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'entry', title: '公开词条', status: 'published', createdAt: NOW, updatedAt: NOW },
  ]).run()
  db.insert(schema.communityComments).values([
    { id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: NOW, updatedAt: NOW },
    { id: 'cm2', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '已公开评论', status: 'published', createdAt: NOW, updatedAt: NOW },
    { id: 'cm3', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '已隐藏评论', status: 'hidden', createdAt: NOW, updatedAt: NOW },
    { id: 'cm4', targetType: 'wiki', targetId: 'c1', userId: 'u2', body: '已删除评论', status: 'deleted', createdAt: NOW, updatedAt: NOW },
  ]).run()
  db.insert(schema.communityTopics).values([
    { id: 'tp1', kind: 'topic', title: '待审话题', body: '待审内容', userId: 'u1', status: 'in-review', createdAt: NOW, updatedAt: NOW },
    { id: 'tp2', kind: 'topic', title: '已公开话题', body: '公开内容', userId: 'u1', status: 'published', createdAt: NOW, updatedAt: NOW },
    { id: 'tp3', kind: 'question', title: '已隐藏话题', body: '隐藏内容', userId: 'u2', status: 'hidden', createdAt: NOW, updatedAt: NOW },
    { id: 'tp4', kind: 'topic', title: '已删除话题', body: '删除内容', userId: 'u2', status: 'deleted', createdAt: NOW, updatedAt: NOW },
  ]).run()
}

describe('/admin 社区审核 Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.cookies.clear()
    state.revalidatePath.mockClear()
    seed(db)
  })

  it('无管理员 Cookie 或仅持社区 Cookie 均被拒绝，不写库不记审计', async () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
    await moderateCommentAction(form({ id: 'cm1', action: 'approve' }))
    state.cookies.set(COMMUNITY_SESSION_COOKIE, createSession('u1', { db, now: Date.now() }))
    await moderateTopicAction(form({ id: 'tp1', action: 'approve' }))
    expect(getStatus(db, 'cm1')).toBe('in-review')
    expect(getStatus(db, 'tp1')).toBe('in-review')
    expect(spy).not.toHaveBeenCalled()
    expect(state.revalidatePath).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('管理员合法流转通过/隐藏/恢复并输出 [community-audit] 结构化日志', async () => {
    state.cookies.set(SESSION_COOKIE, signSession(SECRET))
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
    await moderateCommentAction(form({ id: 'cm1', action: 'approve' }))
    await moderateTopicAction(form({ id: 'tp2', action: 'hide' }))
    await moderateTopicAction(form({ id: 'tp3', action: 'restore' }))
    expect(getStatus(db, 'cm1')).toBe('published')
    expect(getStatus(db, 'tp2')).toBe('hidden')
    expect(getStatus(db, 'tp3')).toBe('published')
    const logs = spy.mock.calls.filter(([tag]) => tag === '[community-audit]')
    expect(logs).toHaveLength(3)
    expect(JSON.parse(String(logs[0][1]))).toMatchObject({
      actor: 'admin', targetType: 'comment', targetId: 'cm1', action: 'approve',
    })
    expect(JSON.parse(String(logs[1][1]))).toMatchObject({
      actor: 'admin', targetType: 'topic', targetId: 'tp2', action: 'hide',
    })
    expect(JSON.parse(String(logs[2][1]))).toMatchObject({
      actor: 'admin', targetType: 'topic', targetId: 'tp3', action: 'restore',
    })
    expect(state.revalidatePath).toHaveBeenCalledWith('/admin')
    spy.mockRestore()
  })

  it('非法流转（deleted、in-review+restore、hidden+approve）与未知 id 被忽略', async () => {
    state.cookies.set(SESSION_COOKIE, signSession(SECRET))
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
    await moderateCommentAction(form({ id: 'cm4', action: 'restore' }))
    await moderateTopicAction(form({ id: 'tp1', action: 'restore' }))
    await moderateCommentAction(form({ id: 'cm3', action: 'approve' }))
    await moderateTopicAction(form({ id: 'missing', action: 'hide' }))
    await moderateCommentAction(form({ id: 'cm1', action: 'bogus' }))
    expect(getStatus(db, 'cm4')).toBe('deleted')
    expect(getStatus(db, 'tp1')).toBe('in-review')
    expect(getStatus(db, 'cm3')).toBe('hidden')
    expect(getStatus(db, 'cm1')).toBe('in-review')
    expect(spy).not.toHaveBeenCalled()
    expect(state.revalidatePath).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})
