import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { getDb, type AppDb } from '@/lib/db/client'
import { communitySessions, communityUsers } from '@/lib/db/schema'

export const COMMUNITY_SESSION_COOKIE = 'totalk_community'
export const COMMUNITY_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

/** 公开页面与导航允许使用的唯一用户视图。 */
export interface CommunityUserView {
  id: string
  username: string
  nickname: string
  avatarSeed: string
  bio: string
  createdAt: number
}

export interface CommunityAuthContext {
  db?: AppDb
  token?: string
  now?: number
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function getCommunityCookieOptions(): {
  httpOnly: boolean
  sameSite: 'lax'
  path: string
  maxAge: number
  secure: boolean
} {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COMMUNITY_SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  }
}

/** 生成 32 字节随机 token，仅将 SHA-256 哈希写入数据库并返回原始 token。 */
export function createSession(userId: string, ctx: { db?: AppDb; now?: number } = {}): string {
  const db = ctx.db ?? getDb()
  const now = ctx.now ?? Date.now()
  const token = randomBytes(32).toString('base64url')
  db.insert(communitySessions).values({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt: now + COMMUNITY_SESSION_MAX_AGE_SECONDS * 1000,
    createdAt: now,
  }).run()
  return token
}

export async function setCommunitySessionCookie(token: string): Promise<void> {
  const store = await cookies()
  store.set(COMMUNITY_SESSION_COOKIE, token, getCommunityCookieOptions())
}

export async function clearCommunitySessionCookie(): Promise<void> {
  const store = await cookies()
  store.delete(COMMUNITY_SESSION_COOKIE)
}

function toUserView(row: {
  id: string
  username: string
  nickname: string
  avatarSeed: string
  bio: string
  createdAt: number
}): CommunityUserView {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    avatarSeed: row.avatarSeed,
    bio: row.bio,
    createdAt: row.createdAt,
  }
}

/** 会话校验单一入口：Cookie → 哈希 → 联表查询，要求未过期且账号 active。 */
export async function getCurrentUser(ctx: CommunityAuthContext = {}): Promise<CommunityUserView | null> {
  const token = ctx.token ?? (await cookies()).get(COMMUNITY_SESSION_COOKIE)?.value
  if (!token) {
    return null
  }
  const db = ctx.db ?? getDb()
  const now = ctx.now ?? Date.now()
  const tokenHash = hashSessionToken(token)
  const rows = db
    .select({
      id: communityUsers.id,
      username: communityUsers.username,
      nickname: communityUsers.nickname,
      avatarSeed: communityUsers.avatarSeed,
      bio: communityUsers.bio,
      createdAt: communityUsers.createdAt,
      status: communityUsers.status,
      expiresAt: communitySessions.expiresAt,
    })
    .from(communitySessions)
    .innerJoin(communityUsers, eq(communitySessions.userId, communityUsers.id))
    .where(eq(communitySessions.tokenHash, tokenHash))
    .all()
  const row = rows[0]
  if (!row) {
    return null
  }
  if (row.expiresAt <= now) {
    db.delete(communitySessions).where(eq(communitySessions.tokenHash, tokenHash)).run()
    return null
  }
  if (row.status !== 'active') {
    return null
  }
  return toUserView(row)
}

/** 删除会话行并清除 Cookie；clearCookie=false 供已统一清 Cookie 的调用方使用。 */
export async function revokeSession(
  token: string,
  ctx: { db?: AppDb; clearCookie?: boolean } = {},
): Promise<void> {
  const db = ctx.db ?? getDb()
  db.delete(communitySessions).where(eq(communitySessions.tokenHash, hashSessionToken(token))).run()
  if (ctx.clearCookie !== false) {
    await clearCommunitySessionCookie()
  }
}

export function findActiveUserByUsername(username: string, db: AppDb = getDb()): CommunityUserView | null {
  const rows = db
    .select({
      id: communityUsers.id,
      username: communityUsers.username,
      nickname: communityUsers.nickname,
      avatarSeed: communityUsers.avatarSeed,
      bio: communityUsers.bio,
      createdAt: communityUsers.createdAt,
    })
    .from(communityUsers)
    .where(and(eq(communityUsers.username, username.trim().toLowerCase()), eq(communityUsers.status, 'active')))
    .all()
  return rows[0] ? toUserView(rows[0]) : null
}
