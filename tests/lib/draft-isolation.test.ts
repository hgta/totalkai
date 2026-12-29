import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import {
  getAllPublishedContent,
  getAssistantBySlug,
  getScoresForAssistant,
  listAssistantProfiles,
  listPublishedContent,
} from '@/lib/queries'
import { loadPublishedVisualData } from '@/lib/visual-page-data'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

// 与 tests/lib/queries.test.ts 相同的内存表结构，避免触碰仓库 data/*.db
const CREATE_TABLE = `
  CREATE TABLE content_items (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    published_at INTEGER, summary TEXT, tags TEXT, source TEXT, data_date INTEGER,
    ai_generated INTEGER, demo INTEGER
  );
  CREATE UNIQUE INDEX content_items_slug_unique ON content_items (slug);
  CREATE INDEX content_items_type_status_idx ON content_items (type, status);
  CREATE TABLE assistant_profiles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    vendor TEXT, entry_url TEXT, capability TEXT, summary TEXT
  );
  CREATE TABLE assistant_scores (
    id TEXT PRIMARY KEY, assistant_id TEXT REFERENCES assistant_profiles(content_id),
    dim_id TEXT, score INTEGER, evidence TEXT
  );
  CREATE UNIQUE INDEX assistant_scores_assistant_dim_unique ON assistant_scores (assistant_id, dim_id);
`

function freshDraftDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  const db = drizzle(sqlite, { schema })
  db.insert(schema.contentItems).values(SEED_ASSISTANTS.map((a, i) => ({
    id: `a${i}`,
    type: 'assistant_profile' as const,
    slug: a.slug,
    title: a.title,
    status: 'draft' as const,
    createdAt: 1,
    updatedAt: 1,
    publishedAt: null,
    aiGenerated: a.aiGenerated,
    demo: a.demo,
  }))).run()
  db.insert(schema.contentItems).values(SEED_REVIEWS.map((r, i) => ({
    id: `r${i}`,
    type: 'review_article' as const,
    slug: r.slug,
    title: r.title,
    status: 'draft' as const,
    createdAt: 1,
    updatedAt: 1,
    publishedAt: null,
    aiGenerated: r.aiGenerated,
    demo: r.demo,
  }))).run()
  db.insert(schema.assistantProfiles).values(SEED_ASSISTANTS.map((a, i) => ({
    contentId: `a${i}`,
    vendor: a.vendor,
    entryUrl: a.entryUrl,
    capability: a.capability,
    summary: a.summary,
  }))).run()
  db.insert(schema.assistantScores).values(
    SEED_ASSISTANTS.flatMap((a, i) =>
      a.scores.map((s, si) => ({
        id: `s${i}-${si}`,
        assistantId: `a${i}`,
        dimId: s.dimId,
        score: s.score,
        evidence: s.evidence,
      })),
    ),
  ).run()
  return db
}

describe('草稿助手与 demo 评分严格隔离', () => {
  it('6 份草稿档案 + 54 条 demo 评分时前台查询只取到示例预览', async () => {
    const db = freshDraftDb()
    const published = await listPublishedContent(db)
    const profiles = await listAssistantProfiles(db)
    const sitemapItems = await getAllPublishedContent(db)
    expect(published).toHaveLength(0)
    expect(profiles).toHaveLength(0)
    expect(sitemapItems).toHaveLength(0)
    expect(await getAssistantBySlug(db, SEED_ASSISTANTS[0].slug)).toBeUndefined()

    const channel = await loadPublishedVisualData(db)
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
    expect(channel.publishedAssistants).toHaveLength(0)
    const rendered = JSON.stringify(channel.series)
    for (const a of SEED_ASSISTANTS) expect(rendered).not.toContain(a.title)
    for (const r of SEED_REVIEWS) expect(rendered).not.toContain(r.title)
  })

  it('发布 2 个助手并替换真实评分后自动切换真实通道并移除示例标注', async () => {
    const db = freshDraftDb()
    expect(SEED_ASSISTANTS.reduce((n, a) => n + a.scores.length, 0)).toBe(54)
    for (const id of ['a0', 'a1']) {
      db.update(schema.contentItems)
        .set({ status: 'published', publishedAt: 1, demo: false })
        .where(eq(schema.contentItems.id, id))
        .run()
      for (const s of SEED_ASSISTANTS[Number(id[1])].scores) {
        db.update(schema.assistantScores)
          .set({ score: s.score, evidence: '人工复核实测' })
          .where(eq(schema.assistantScores.assistantId, id))
          .run()
      }
    }

    const profiles = await listAssistantProfiles(db)
    expect(profiles.map((p) => p.slug)).toEqual([SEED_ASSISTANTS[0].slug, SEED_ASSISTANTS[1].slug])

    const channel = await loadPublishedVisualData(db)
    expect(channel.preview).toBe(false)
    expect(channel.series.map((s) => s.label)).toEqual([SEED_ASSISTANTS[0].title, SEED_ASSISTANTS[1].title])
    expect(Object.keys(channel.series[0].scores)).toEqual(EVALUATION_DIMENSIONS.map((d) => d.id))
    expect(channel.series).not.toEqual(SAMPLE_PREVIEW_SERIES)
  })
})
