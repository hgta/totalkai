import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityTables } from '@/lib/db/migrate'
import { ensureCommunityInteractionTables } from '@/lib/db/migrate'
import {
  requirePublishedAssistant,
  requirePublishedComment,
  requirePublishedContent,
  requirePublishedTopic,
} from '@/lib/community-targets'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

describe('社区互动目标校验', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    db.insert(schema.communityUsers).values({
      id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝',
      passwordHash: 'scrypt$aa$bb', avatarSeed: 'u1', createdAt: 1, updatedAt: 1,
    }).run()
    db.insert(schema.contentItems).values([
      { id: 'wiki-pub', type: 'wiki', slug: 'pub', title: '公开词条', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'wiki-draft', type: 'wiki', slug: 'draft', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1 },
      { id: 'assistant-pub', type: 'assistant_profile', slug: 'pub-ai', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'assistant-draft', type: 'assistant_profile', slug: 'draft-ai', title: '草稿助手', status: 'in-review', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityComments).values([
      { id: 'cm-pub', targetType: 'wiki', targetId: 'wiki-pub', userId: 'u1', body: '公开评论', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'cm-pending', targetType: 'wiki', targetId: 'wiki-pub', userId: 'u1', body: '待审评论', status: 'in-review', createdAt: 1, updatedAt: 1 },
      { id: 'cm-draft-target', targetType: 'wiki', targetId: 'wiki-draft', userId: 'u1', body: '草稿下评论', status: 'published', createdAt: 1, updatedAt: 1 },
    ]).run()
    db.insert(schema.communityTopics).values([
      { id: 'tp-pub', userId: 'u1', kind: 'topic', title: '公开话题', body: '正文', status: 'published', createdAt: 1, updatedAt: 1 },
      { id: 'tp-hidden', userId: 'u1', kind: 'topic', title: '隐藏话题', body: '正文', status: 'hidden', createdAt: 1, updatedAt: 1 },
    ]).run()
  })

  it('requirePublishedContent 只命中 published 且类型匹配', async () => {
    expect((await requirePublishedContent(db, 'wiki-pub'))?.id).toBe('wiki-pub')
    expect((await requirePublishedContent(db, 'wiki-pub', 'wiki'))?.id).toBe('wiki-pub')
    expect(await requirePublishedContent(db, 'wiki-pub', 'assistant_profile')).toBeNull()
    expect(await requirePublishedContent(db, 'wiki-draft')).toBeNull()
    expect(await requirePublishedContent(db, 'missing')).toBeNull()
  })

  it('requirePublishedAssistant 只命中已发布 assistant_profile', async () => {
    expect((await requirePublishedAssistant(db, 'assistant-pub'))?.id).toBe('assistant-pub')
    expect(await requirePublishedAssistant(db, 'assistant-draft')).toBeNull()
    expect(await requirePublishedAssistant(db, 'wiki-pub')).toBeNull()
  })

  it('requirePublishedComment 同时要求评论 published 且所属内容 published', async () => {
    expect((await requirePublishedComment(db, 'cm-pub'))?.id).toBe('cm-pub')
    expect(await requirePublishedComment(db, 'cm-pending')).toBeNull()
    expect(await requirePublishedComment(db, 'cm-draft-target')).toBeNull()
    expect(await requirePublishedComment(db, 'missing')).toBeNull()
  })

  it('requirePublishedTopic 只命中 published 话题', async () => {
    expect((await requirePublishedTopic(db, 'tp-pub'))?.id).toBe('tp-pub')
    expect(await requirePublishedTopic(db, 'tp-hidden')).toBeNull()
    expect(await requirePublishedTopic(db, 'missing')).toBeNull()
  })
})
