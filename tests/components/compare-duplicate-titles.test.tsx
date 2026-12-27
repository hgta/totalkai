import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import ComparePage from '@/app/compare/page'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import * as schema from '@/lib/db/schema'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { VisualSeries } from '@/lib/visual-data'

const state = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))

const CREATE_TABLE = `
  CREATE TABLE content_items (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    published_at INTEGER, summary TEXT, tags TEXT, source TEXT, data_date INTEGER,
    ai_generated INTEGER, demo INTEGER
  );
  CREATE UNIQUE INDEX content_items_slug_unique ON content_items (slug);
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

function duplicateTitleDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  const db = drizzle(sqlite, { schema })
  const dim = EVALUATION_DIMENSIONS[0].id
  db.insert(schema.contentItems).values([
    { id: 'a1', type: 'assistant_profile', slug: 'same-a', title: '同名助手', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1, demo: false },
    { id: 'a2', type: 'assistant_profile', slug: 'same-b', title: '同名助手', status: 'published', createdAt: 2, updatedAt: 2, publishedAt: 1, demo: false },
    { id: 'a3', type: 'assistant_profile', slug: 'other-c', title: '另一个助手', status: 'published', createdAt: 3, updatedAt: 3, publishedAt: 1, demo: false },
  ]).run()
  db.insert(schema.assistantProfiles).values([
    { contentId: 'a1' }, { contentId: 'a2' }, { contentId: 'a3' },
  ]).run()
  db.insert(schema.assistantScores).values([
    { id: 's1', assistantId: 'a1', dimId: dim, score: 88, evidence: '实测' },
    { id: 's2', assistantId: 'a2', dimId: dim, score: 44, evidence: '实测' },
    { id: 's3', assistantId: 'a3', dimId: dim, score: 66, evidence: '实测' },
  ]).run()
  return db
}

describe('已发布助手重名时的身份区分', () => {
  it('对比页仅按选中的 slug 筛出对应序列，不串入同名未选助手分数', async () => {
    state.db = duplicateTitleDb()
    const html = renderToStaticMarkup(
      await ComparePage({ searchParams: Promise.resolve({ ids: 'same-a,other-c' }) }),
    )
    expect(html).toContain('>88<')
    expect(html).toContain('>66<')
    expect(html).not.toContain('>44<')
    expect((html.match(/同名助手/g) ?? []).length).toBe(1)
  })

  it('重名序列在榜单、雷达与矩阵中不会产生重复 React key 告警', () => {
    const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
    const duplicate: VisualSeries[] = [
      { id: 'a1', label: '同名助手', scores: Object.fromEntries(ids.map((id) => [id, 88])) },
      { id: 'a2', label: '同名助手', scores: Object.fromEntries(ids.map((id) => [id, 44])) },
    ]
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      renderToStaticMarkup(<RankingCard series={duplicate} preview={false} />)
      renderToStaticMarkup(<DimensionRadar series={duplicate} title="重名雷达" preview={false} />)
      renderToStaticMarkup(<ScoreMatrix series={duplicate} preview={false} />)
      expect(spy.mock.calls.join(' ')).not.toContain('same key')
    } finally {
      spy.mockRestore()
    }
  })
})
