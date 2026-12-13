import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'

const CREATE_TABLE = `
  CREATE TABLE content_items (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    published_at INTEGER,
    summary TEXT,
    tags TEXT,
    source TEXT,
    data_date INTEGER,
    ai_generated INTEGER,
    demo INTEGER
  );
  CREATE UNIQUE INDEX content_items_slug_unique ON content_items (slug);
  CREATE INDEX content_items_type_status_idx ON content_items (type, status);
  CREATE TABLE wiki_entries (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    dimension TEXT,
    method TEXT,
    scenario TEXT,
    term TEXT,
    body TEXT
  );
  CREATE TABLE assistant_profiles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    vendor TEXT,
    entry_url TEXT,
    capability TEXT,
    summary TEXT
  );
  CREATE TABLE review_articles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    body TEXT,
    related_assistants TEXT,
    related_dimensions TEXT
  );
  CREATE TABLE assistant_scores (
    id TEXT PRIMARY KEY,
    assistant_id TEXT REFERENCES assistant_profiles(content_id),
    dim_id TEXT,
    score INTEGER,
    evidence TEXT
  );
  CREATE UNIQUE INDEX assistant_scores_assistant_dim_unique ON assistant_scores (assistant_id, dim_id);
`

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  return drizzle(sqlite, { schema })
}

const row = {
  id: 'c1',
  type: 'wiki' as const,
  slug: 'hello',
  title: '你好',
  status: 'draft' as const,
  createdAt: 1,
  updatedAt: 1,
  publishedAt: null,
}

describe('content_items', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
  })

  it('可插入一条记录', () => {
    db.insert(schema.contentItems).values(row).run()
    expect(db.select().from(schema.contentItems).all()).toHaveLength(1)
  })

  it('重复 slug 触发唯一约束冲突', () => {
    db.insert(schema.contentItems).values(row).run()
    expect(() =>
      db.insert(schema.contentItems).values({ ...row, id: 'c2' }).run(),
    ).toThrow()
  })

  it('status 缺省为 draft', () => {
    db.insert(schema.contentItems).values({ ...row, status: undefined }).run()
    expect(db.select().from(schema.contentItems).all()[0].status).toBe('draft')
  })

  it('6 个元数据列可空，缺省不影响插入', () => {
    db.insert(schema.contentItems).values(row).run()
    const saved = db.select().from(schema.contentItems).all()[0]
    expect(saved.summary).toBeNull()
    expect(saved.aiGenerated).toBeNull()
    expect(saved.demo).toBeNull()
  })

  it('可写入元数据列并读回（含 demo 与 aiGenerated 布尔）', () => {
    db.insert(schema.contentItems)
      .values({
        ...row,
        summary: '摘要',
        tags: ['幻觉控制', '术语'],
        source: 'AI 生成',
        dataDate: 20261213,
        aiGenerated: true,
        demo: false,
      })
      .run()
    const saved = db.select().from(schema.contentItems).all()[0]
    expect(saved.tags).toEqual(['幻觉控制', '术语'])
    expect(saved.aiGenerated).toBe(true)
    expect(saved.demo).toBe(false)
  })
})

describe('扩展表', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    db.insert(schema.contentItems).values(row).run()
  })

  it('wiki_entries 可插入并关联基表', () => {
    db.insert(schema.wikiEntries)
      .values({ contentId: 'c1', dimension: 'hallucination', scenario: '售后客服', body: '## 定义' })
      .run()
    const rows = db.select().from(schema.wikiEntries).all()
    expect(rows).toHaveLength(1)
    expect(rows[0].body).toBe('## 定义')
  })

  it('assistant_profiles 可插入厂商与入口', () => {
    db.insert(schema.assistantProfiles)
      .values({ contentId: 'c1', vendor: '某厂商', entryUrl: 'https://example.com', capability: '导购', summary: '摘要' })
      .run()
    expect(db.select().from(schema.assistantProfiles).all()[0].vendor).toBe('某厂商')
  })

  it('review_articles 可插入关联字段', () => {
    db.insert(schema.reviewArticles)
      .values({ contentId: 'c1', body: '正文', relatedAssistants: ['a1'], relatedDimensions: ['hallucination'] })
      .run()
    const saved = db.select().from(schema.reviewArticles).all()[0]
    expect(saved.relatedAssistants).toEqual(['a1'])
  })

  it('assistant_scores 一维一行可插入', () => {
    db.insert(schema.assistantProfiles).values({ contentId: 'c1' }).run()
    db.insert(schema.assistantScores)
      .values({ id: 's1', assistantId: 'c1', dimId: 'hallucination', score: 85, evidence: '实测' })
      .run()
    expect(db.select().from(schema.assistantScores).all()[0].score).toBe(85)
  })

  it('assistant_scores 同一助手同一维度不可重复', () => {
    db.insert(schema.assistantProfiles).values({ contentId: 'c1' }).run()
    db.insert(schema.assistantScores)
      .values({ id: 's1', assistantId: 'c1', dimId: 'hallucination', score: 85, evidence: '' })
      .run()
    expect(() =>
      db.insert(schema.assistantScores)
        .values({ id: 's2', assistantId: 'c1', dimId: 'hallucination', score: 70, evidence: '' })
        .run(),
    ).toThrow()
  })
})
