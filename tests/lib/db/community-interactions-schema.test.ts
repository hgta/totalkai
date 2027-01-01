import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables } from '@/lib/db/migrate'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

function tableNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

function indexNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

const user = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  createdAt: 100,
  updatedAt: 100,
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.communityUsers).values(user).run()
  db.insert(schema.contentItems).values([
    { id: 'c1', type: 'wiki', slug: 'published-entry', title: '已发布词条', status: 'published', createdAt: 100, updatedAt: 100 },
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '助手', status: 'published', createdAt: 100, updatedAt: 100 },
  ]).run()
}

describe('社区互动 schema 与 0003 迁移', () => {
  it('0000–0003 顺序迁移后六张表与全部索引存在', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    expect(tableNames(db)).toEqual(expect.arrayContaining([
      'community_comments',
      'community_reactions',
      'community_bookmarks',
      'community_follows',
      'community_topics',
      'community_votes',
    ]))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'community_comments_target_idx',
      'community_comments_user_idx',
      'community_comments_parent_idx',
      'community_comments_status_idx',
      'community_reactions_user_unique',
      'community_reactions_target_idx',
      'community_bookmarks_user_unique',
      'community_bookmarks_user_idx',
      'community_follows_user_unique',
      'community_follows_target_idx',
      'community_topics_status_idx',
      'community_topics_user_idx',
      'community_topics_dimension_idx',
      'community_votes_user_unique',
      'community_votes_assistant_idx',
    ]))
  })

  it('默认状态、唯一约束与级联行为符合设计', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    seed(db)

    db.insert(schema.communityComments).values({
      id: 'cm1', targetType: 'wiki', targetId: 'c1', userId: 'u1', body: '评论', createdAt: 100, updatedAt: 100,
    }).run()
    expect(db.select().from(schema.communityComments).all()[0].status).toBe('in-review')

    const reaction = { id: 'r1', userId: 'u1', targetType: 'content' as const, targetId: 'c1', kind: 'useful' as const, createdAt: 100 }
    db.insert(schema.communityReactions).values(reaction).run()
    expect(() => db.insert(schema.communityReactions).values({ ...reaction, id: 'r2' }).run()).toThrow()

    db.insert(schema.communityBookmarks).values({ id: 'b1', userId: 'u1', contentId: 'c1', createdAt: 100 }).run()
    expect(() => db.insert(schema.communityBookmarks).values({ id: 'b2', userId: 'u1', contentId: 'c1', createdAt: 101 }).run()).toThrow()

    db.insert(schema.communityFollows).values({ id: 'f1', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 100 }).run()
    expect(() => db.insert(schema.communityFollows).values({ id: 'f2', userId: 'u1', targetType: 'assistant', targetId: 'a1', createdAt: 101 }).run()).toThrow()

    db.insert(schema.communityTopics).values({
      id: 't1', userId: 'u1', kind: 'question', title: '标题', body: '正文', dimensionId: null, relatedContentId: 'c1', createdAt: 100, updatedAt: 100,
    }).run()
    expect(db.select().from(schema.communityTopics).all()[0].status).toBe('in-review')

    db.insert(schema.communityVotes).values({
      id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 100, updatedAt: 100,
    }).run()
    expect(() => db.insert(schema.communityVotes).values({
      id: 'v2', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 101, updatedAt: 101,
    }).run()).toThrow()

    db.delete(schema.communityUsers).run()
    expect(db.select().from(schema.communityComments).all()).toHaveLength(0)
    expect(db.select().from(schema.communityReactions).all()).toHaveLength(0)
    expect(db.select().from(schema.communityBookmarks).all()).toHaveLength(0)
    expect(db.select().from(schema.communityFollows).all()).toHaveLength(0)
    expect(db.select().from(schema.communityTopics).all()).toHaveLength(0)
    expect(db.select().from(schema.communityVotes).all()).toHaveLength(0)
  })

  it('ensureCommunityInteractionTables 在空库与已迁移库上重复执行幂等且不丢既有数据', () => {
    const empty = freshDb()
    ensureCommunityInteractionTables(empty)
    ensureCommunityInteractionTables(empty)
    expect(indexNames(empty)).toEqual(expect.arrayContaining([
      'community_comments_target_idx',
      'community_votes_user_unique',
    ]))

    const migrated = freshDb()
    migrate(migrated, { migrationsFolder: './drizzle' })
    seed(migrated)
    ensureCommunityInteractionTables(migrated)
    ensureCommunityInteractionTables(migrated)
    expect(migrated.select().from(schema.contentItems).all()).toHaveLength(2)
  })

  it('journal 含 idx 3 条目且 0003 SQL 含 breakpoint 与级联外键', () => {
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
      entries: { idx: number; tag: string; breakpoints: boolean }[]
    }
    expect(journal.entries.map((entry) => entry.idx)).toEqual([0, 1, 2, 3, 4])
    expect(journal.entries[3]).toMatchObject({ tag: '0003_community_interactions', breakpoints: true })
    const sql = readFileSync('drizzle/0003_community_interactions.sql', 'utf8')
    expect(sql).toContain('--> statement-breakpoint')
    expect(sql).toContain('ON DELETE cascade')
    expect(sql).toContain('CREATE UNIQUE INDEX `community_votes_user_unique`')
  })
})
