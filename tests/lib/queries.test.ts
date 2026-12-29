import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import {
  getAllPublishedContent,
  getAssistantBySlug,
  getPublishedBySlug,
  getReviewBySlug,
  getScoresForAssistant,
  getWikiBySlug,
  listAssistantProfiles,
  listPublishedContent,
  listReviewArticles,
  listWikiEntries,
} from '@/lib/queries'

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
    dimension TEXT, method TEXT, scenario TEXT, term TEXT, body TEXT
  );
  CREATE TABLE assistant_profiles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    vendor TEXT, entry_url TEXT, capability TEXT, summary TEXT
  );
  CREATE TABLE review_articles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    body TEXT, related_assistants TEXT, related_dimensions TEXT
  );
  CREATE TABLE assistant_scores (
    id TEXT PRIMARY KEY,
    assistant_id TEXT REFERENCES assistant_profiles(content_id),
    dim_id TEXT, score INTEGER, evidence TEXT
  );
  CREATE UNIQUE INDEX assistant_scores_assistant_dim_unique ON assistant_scores (assistant_id, dim_id);
`

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  return drizzle(sqlite, { schema })
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.contentItems)
    .values([
      { id: 'w1', type: 'wiki', slug: 'pub-wiki', title: '已发布词条', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1, aiGenerated: true, demo: false },
      { id: 'w2', type: 'wiki', slug: 'draft-wiki', title: '草稿词条', status: 'draft', createdAt: 1, updatedAt: 1, publishedAt: null },
      { id: 'a1', type: 'assistant_profile', slug: 'pub-assistant', title: '已发布助手', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1 },
      { id: 'a2', type: 'assistant_profile', slug: 'draft-assistant', title: '草稿助手', status: 'draft', createdAt: 1, updatedAt: 1, publishedAt: null },
      { id: 'r1', type: 'review_article', slug: 'pub-review', title: '已发布文章', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 100 },
      { id: 'r2', type: 'review_article', slug: 'pub-review-2', title: '更新文章', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 200 },
    ])
    .run()
  db.insert(schema.wikiEntries)
    .values([
      { contentId: 'w1', dimension: 'hallucination', scenario: '售后客服', body: '定义正文' },
      { contentId: 'w2', dimension: 'hallucination', scenario: '电商导购', body: '草稿正文' },
    ])
    .run()
  db.insert(schema.assistantProfiles)
    .values([
      { contentId: 'a1', vendor: '厂商A', entryUrl: 'https://a.example', capability: '导购', summary: '摘要A' },
      { contentId: 'a2', vendor: '厂商B', entryUrl: 'https://b.example', capability: '客服', summary: '摘要B' },
    ])
    .run()
  db.insert(schema.reviewArticles)
    .values([
      { contentId: 'r1', body: '文章一', relatedAssistants: ['pub-assistant'], relatedDimensions: ['hallucination'] },
      { contentId: 'r2', body: '文章二', relatedAssistants: [], relatedDimensions: [] },
    ])
    .run()
  db.insert(schema.assistantScores)
    .values([
      { id: 's1', assistantId: 'a1', dimId: 'hallucination', score: 85, evidence: '实测' },
    ])
    .run()
}

describe('前台查询（基础）', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    seed(db)
  })

  it('列表仅返回已发布内容', async () => {
    const rows = await listPublishedContent(db)
    expect(rows.map((r) => r.slug).sort()).toEqual(
      ['pub-wiki', 'pub-assistant', 'pub-review', 'pub-review-2'].sort(),
    )
  })

  it('可按类型过滤', async () => {
    const rows = await listPublishedContent(db, 'wiki')
    expect(rows).toHaveLength(1)
    expect(rows[0].slug).toBe('pub-wiki')
  })

  it('按 slug 取已发布内容', async () => {
    expect((await getPublishedBySlug(db, 'pub-wiki'))?.title).toBe('已发布词条')
  })

  it('草稿按 slug 查询返回 undefined', async () => {
    expect(await getPublishedBySlug(db, 'draft-wiki')).toBeUndefined()
  })
})

describe('扩展表关联查询', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    seed(db)
  })

  it('wiki 列表含扩展字段且排除草稿', async () => {
    const rows = await listWikiEntries(db)
    expect(rows).toHaveLength(1)
    expect(rows[0].slug).toBe('pub-wiki')
    expect(rows[0].body).toBe('定义正文')
    expect(rows[0].scenario).toBe('售后客服')
  })

  it('wiki 详情按 slug 返回已发布词条', async () => {
    expect((await getWikiBySlug(db, 'pub-wiki'))?.title).toBe('已发布词条')
    expect(await getWikiBySlug(db, 'draft-wiki')).toBeUndefined()
  })

  it('wiki 查询带出 aiGenerated/demo 标记（前台 AI 标注回归）', async () => {
    const fromList = (await listWikiEntries(db))[0]
    const bySlug = await getWikiBySlug(db, 'pub-wiki')
    expect(fromList.aiGenerated).toBe(true)
    expect(fromList.demo).toBe(false)
    expect(bySlug?.aiGenerated).toBe(true)
    expect(bySlug?.demo).toBe(false)
  })

  it('助手列表含厂商且排除草稿', async () => {
    const rows = await listAssistantProfiles(db)
    expect(rows).toHaveLength(1)
    expect(rows[0].vendor).toBe('厂商A')
    expect(rows[0].slug).toBe('pub-assistant')
  })

  it('助手评分按 content_id 返回', async () => {
    expect((await getAssistantBySlug(db, 'pub-assistant'))?.vendor).toBe('厂商A')
    const scores = await getScoresForAssistant(db, 'a1')
    expect(scores).toHaveLength(1)
    expect(scores[0].score).toBe(85)
  })

  it('文章列表按 publishedAt 倒序', async () => {
    const rows = await listReviewArticles(db)
    expect(rows.map((r) => r.slug)).toEqual(['pub-review-2', 'pub-review'])
  })

  it('文章详情含关联字段', async () => {
    const article = await getReviewBySlug(db, 'pub-review')
    expect(article?.body).toBe('文章一')
    expect(article?.relatedAssistants).toEqual(['pub-assistant'])
  })

  it('sitemap 查询仅返回已发布内容', async () => {
    const rows = await getAllPublishedContent(db)
    expect(rows.every((r) => r.status === 'published')).toBe(true)
    expect(rows).toHaveLength(4)
  })

  // 草稿助手的评分不得进入已发布助手列表或 sitemap
  it('草稿助手的评分不进入已发布助手列表或 sitemap', async () => {
    const profiles = await listAssistantProfiles(db)
    expect(profiles.map((p) => p.slug)).toEqual(['pub-assistant'])
    const sitemapRows = await getAllPublishedContent(db)
    expect(sitemapRows.some((r) => r.slug === 'draft-assistant')).toBe(false)
    expect(sitemapRows.some((r) => r.title === '草稿词条')).toBe(false)
  })
})
