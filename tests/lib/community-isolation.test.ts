import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { SESSION_COOKIE, signSession, verifyAdminAction } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, createSession, getCurrentUser, hashSessionToken } from '@/lib/community-auth'
import { listPublishedContent } from '@/lib/queries'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT:${to}`) }),
}))
const cookieStore = state.cookies
const redirect = state.redirect
const SECRET = 'test-admin-secret-at-least-16'
const NOW = 1_700_000_000_000

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
  }),
}))
vi.mock('next/navigation', () => ({ redirect: (to: string) => state.redirect(to) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-admin-secret-at-least-16' }) }))

import AdminGuardLayout from '@/app/admin/(protected)/layout'

function freshDb() {
  const sqlite = new Database(':memory:')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  return db
}

function insertUser(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values({
    id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝',
    passwordHash: 'scrypt$aa$bb', avatarSeed: 'u1', bio: '', status: 'active',
    createdAt: NOW, updatedAt: NOW,
  }).run()
}

describe('社区身份与管理员权限隔离', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    cookieStore.clear()
    redirect.mockClear()
  })

  it('两个 Cookie 名称独立，管理员 token 不能通过社区校验，社区 token 不能通过管理员校验', async () => {
    expect(SESSION_COOKIE).toBe('totalk_admin')
    expect(COMMUNITY_SESSION_COOKIE).toBe('totalk_community')
    expect(SESSION_COOKIE).not.toBe(COMMUNITY_SESSION_COOKIE)

    insertUser(db)
    const communityToken = createSession('u1', { db, now: NOW })
    expect(verifyAdminAction(communityToken, SECRET)).toBe(false)

    cookieStore.set(SESSION_COOKIE, signSession(SECRET, NOW))
    expect(await getCurrentUser({ db, now: NOW })).toBeNull()
    expect(db.select().from(schema.communitySessions)
      .where(eq(schema.communitySessions.tokenHash, hashSessionToken(signSession(SECRET, NOW))))
      .all()).toHaveLength(0)
  })

  it('仅持 totalk_community Cookie 访问 /admin 被重定向到 /admin/login', async () => {
    insertUser(db)
    const token = createSession('u1', { db, now: NOW })
    cookieStore.set(COMMUNITY_SESSION_COOKIE, token)
    expect(await getCurrentUser({ db, now: NOW })).not.toBeNull()

    await expect(AdminGuardLayout({ children: null })).rejects.toThrow('NEXT_REDIRECT:/admin/login')
    expect(redirect).toHaveBeenCalledWith('/admin/login')
  })

  it('禁用用户读取时立即删除残留会话，重新启用也不会复活旧 token', async () => {
    insertUser(db)
    const token = createSession('u1', { db, now: NOW })
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 1 })).toBeNull()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    db.update(schema.communityUsers).set({ status: 'active' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 2 })).toBeNull()
  })

  it('社区用户存在不影响 publishedOnly() 与访客公开内容读取', async () => {
    insertUser(db)
    db.insert(schema.contentItems).values([
      { id: 'c1', type: 'wiki', slug: 'pub', title: '已发布词条', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'c2', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
    ]).run()
    const published = await listPublishedContent(db)
    expect(published.map((c) => c.slug)).toEqual(['pub'])
    expect(JSON.stringify(published)).not.toContain('alice@example.com')
  })

  it('Spec Patch 已在 design.md 与 community-identity/spec.md 落定', () => {
    const design = readFileSync('openspec/changes/archive/2026-12-27-community-identity-and-auth/design.md', 'utf8')
    expect(design).toContain('drizzle/0002_*.sql')
    expect(design).toContain('ensureCommunityTables')
    expect(design).toContain('computeCommunityBadge(contributionCount)')
    expect(design).toContain('8–128 字符且同时包含字母与数字')
    expect(design).toContain('15 分钟窗口内')

    const spec = readFileSync('openspec/changes/archive/2026-12-27-community-identity-and-auth/specs/community-identity/spec.md', 'utf8')
    expect(spec).toContain('徽章档位由贡献数纯函数计算')
    expect(spec).toContain('已审核通过的有效贡献数')
  })
})
