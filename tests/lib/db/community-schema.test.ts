import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

function indexNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as { name: string }[])
    .map((r) => r.name)
    .sort()
}

const userRow = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  createdAt: 100,
  updatedAt: 100,
}

describe('社区身份 schema 与迁移', () => {
  it('0000/0001/0002 顺序迁移后两张表与 4 个索引存在', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    const tables = (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
      .map((r) => r.name)
    expect(tables).toEqual(expect.arrayContaining(['community_users', 'community_sessions']))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_users_username_unique',
      'community_sessions_user_idx',
      'community_sessions_expires_idx',
    ]))
  })

  it('邮箱与用户名唯一、状态与简介有默认值、会话删除时级联', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    db.insert(schema.communityUsers).values(userRow).run()
    const saved = db.select().from(schema.communityUsers).all()[0]
    expect(saved.status).toBe('active')
    expect(saved.bio).toBe('')
    expect(() =>
      db.insert(schema.communityUsers).values({ ...userRow, id: 'u2' }).run(),
    ).toThrow()
    expect(() =>
      db.insert(schema.communityUsers).values({ ...userRow, id: 'u3', email: 'other@example.com' }).run(),
    ).toThrow()

    db.insert(schema.communitySessions)
      .values({ tokenHash: 'h1', userId: 'u1', expiresAt: 200, createdAt: 100 })
      .run()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(1)
    db.delete(schema.communityUsers).run()
    expect(db.select().from(schema.communitySessions).all()).toHaveLength(0)
  })

  it('ensureCommunityTables 在空库上重复执行幂等', () => {
    const db = freshDb()
    ensureCommunityTables(db)
    ensureCommunityTables(db)
    db.insert(schema.communityUsers).values(userRow).run()
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_users_username_unique',
      'community_sessions_user_idx',
      'community_sessions_expires_idx',
    ]))
    expect(db.select().from(schema.communityUsers).all()).toHaveLength(1)
  })

  it('已有 0000/0001 的库执行守护补表且不丢既有内容数据', () => {
    const db = freshDb()
    for (const file of ['drizzle/0000_silky_ikaris.sql', 'drizzle/0001_aspiring_morg.sql']) {
      db.$client.exec(readFileSync(file, 'utf8').split('--> statement-breakpoint').join('\n'))
    }
    db.insert(schema.contentItems).values({
      id: 'c1', type: 'wiki', slug: 'hello', title: '你好',
      status: 'published', createdAt: 1, updatedAt: 1,
    }).run()

    ensureCommunityTables(db)
    ensureCommunityTables(db)

    expect(db.select().from(schema.contentItems).all()[0].title).toBe('你好')
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_users_email_unique',
      'community_sessions_user_idx',
    ]))
  })

  it('journal 含 idx 2 条目且 0002 SQL 与既有风格一致', () => {
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
      entries: { idx: number; tag: string; breakpoints: boolean }[]
    }
    expect(journal.entries.map((e) => e.idx)).toEqual([0, 1, 2, 3, 4])
    expect(journal.entries[2]).toMatchObject({ tag: '0002_community_identity', breakpoints: true })
    const sql = readFileSync('drizzle/0002_community_identity.sql', 'utf8')
    expect(sql).toContain('--> statement-breakpoint')
    expect(sql).toContain('ON DELETE cascade')
  })
})
