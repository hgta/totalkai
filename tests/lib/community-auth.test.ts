import { createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'
import {
  COMMUNITY_SESSION_COOKIE,
  COMMUNITY_SESSION_MAX_AGE_SECONDS,
  clearCommunitySessionCookie,
  createSession,
  findActiveUserByUsername,
  getCommunityCookieOptions,
  getCurrentUser,
  hashSessionToken,
  revokeSession,
  setCommunitySessionCookie,
  type CommunityUserView,
} from '@/lib/community-auth'

type CookieOptions = ReturnType<typeof getCommunityCookieOptions>
const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  setCalls: [] as { name: string; value: string; options: CookieOptions }[],
  deleted: [] as string[],
}))
const cookieStore = state.cookies
const setCalls = state.setCalls
const deletedCookies = state.deleted

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name) ? { name, value: state.cookies.get(name)! } : undefined,
    set: (name: string, value: string, options: CookieOptions) => {
      state.cookies.set(name, value)
      state.setCalls.push({ name, value, options })
    },
    delete: (name: string) => {
      state.cookies.delete(name)
      state.deleted.push(name)
    },
  }),
}))

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  ensureCommunityTables(db)
  return db
}

const NOW = 1_700_000_000_000
const USER = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  bio: '关注评测方法',
  status: 'active' as const,
  createdAt: NOW - 1000,
  updatedAt: NOW - 1000,
}

describe('社区会话核心', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    cookieStore.clear()
    setCalls.length = 0
    deletedCookies.length = 0
    db.insert(schema.communityUsers).values(USER).run()
    vi.stubEnv('NODE_ENV', 'development')
  })

  it('createSession 只存 SHA-256 哈希、7 天过期并返回 32 字节 base64url token', () => {
    const token = createSession('u1', { db, now: NOW })
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const rows = db.select().from(schema.communitySessions).all()
    expect(rows).toHaveLength(1)
    expect(rows[0].tokenHash).toBe(createHash('sha256').update(token).digest('hex'))
    expect(rows[0].tokenHash).not.toBe(token)
    expect(rows[0].expiresAt).toBe(NOW + 7 * 24 * 60 * 60 * 1000)
    expect(hashSessionToken(token)).toBe(rows[0].tokenHash)
  })

  it('Cookie 名独立且属性满足 HttpOnly / SameSite=Lax / Path=/ / 7 天，生产开启 Secure', async () => {
    expect(COMMUNITY_SESSION_COOKIE).toBe('totalk_community')
    expect(COMMUNITY_SESSION_MAX_AGE_SECONDS).toBe(60 * 60 * 24 * 7)
    const token = createSession('u1', { db, now: NOW })
    await setCommunitySessionCookie(token)
    expect(setCalls[0].name).toBe(COMMUNITY_SESSION_COOKIE)
    expect(setCalls[0].value).toBe(token)
    expect(setCalls[0].options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800, secure: false })
    vi.stubEnv('NODE_ENV', 'production')
    expect(getCommunityCookieOptions().secure).toBe(true)
  })

  it('getCurrentUser 返回仅含 6 个字段的最小视图，不泄露邮箱与密码哈希', async () => {
    const token = createSession('u1', { db, now: NOW })
    const user = await getCurrentUser({ db, token, now: NOW + 1000 })
    expect(user).toEqual<CommunityUserView>({
      id: 'u1',
      username: 'alice_01',
      nickname: '爱丽丝',
      avatarSeed: 'u1',
      bio: '关注评测方法',
      createdAt: NOW - 1000,
    })
    expect(JSON.stringify(user)).not.toContain(USER.email)
    expect(JSON.stringify(user)).not.toContain(USER.passwordHash)
  })

  it('无 Cookie、篡改 token、过期与禁用用户均返回 null，过期会话被清理', async () => {
    const token = createSession('u1', { db, now: NOW })
    expect(await getCurrentUser({ db, token: undefined, now: NOW })).toBeNull()
    expect(await getCurrentUser({ db, token: `${token}x`, now: NOW })).toBeNull()
    expect(await getCurrentUser({ db, token, now: NOW + COMMUNITY_SESSION_MAX_AGE_SECONDS * 1000 })).toBeNull()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)

    createSession('u1', { db, now: NOW })
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(await getCurrentUser({ db, token, now: NOW + 1000 })).toBeNull()
  })

  it('禁用用户即使持有未过期会话也返回 null', async () => {
    const activeToken = createSession('u1', { db, now: NOW })
    expect(await getCurrentUser({ db, token: activeToken, now: NOW + 1000 })).not.toBeNull()
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(await getCurrentUser({ db, token: activeToken, now: NOW + 1000 })).toBeNull()
  })

  it('revokeSession 删除会话行并清除 Cookie', async () => {
    const token = createSession('u1', { db, now: NOW })
    cookieStore.set(COMMUNITY_SESSION_COOKIE, token)
    expect(await getCurrentUser({ db, now: NOW + 1 })).not.toBeNull()
    await revokeSession(token, { db })
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
    expect(deletedCookies).toContain(COMMUNITY_SESSION_COOKIE)
    expect(await getCurrentUser({ db, now: NOW + 2 })).toBeNull()
    await clearCommunitySessionCookie()
    expect(cookieStore.has(COMMUNITY_SESSION_COOKIE)).toBe(false)
  })

  it('findActiveUserByUsername 按用户名查活跃用户，禁用或未知返回 null', () => {
    expect(findActiveUserByUsername('  ALICE_01 ', db)?.nickname).toBe('爱丽丝')
    expect(findActiveUserByUsername('nobody', db)).toBeNull()
    db.update(schema.communityUsers).set({ status: 'disabled' }).run()
    expect(findActiveUserByUsername('alice_01', db)).toBeNull()
  })
})
