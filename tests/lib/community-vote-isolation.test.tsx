import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import { getScoresForAssistant } from '@/lib/queries'
import { parseCompareIds } from '@/lib/compare'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { ScoreCard } from '@/components/content/score-card'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import type { VisualSeries } from '@/lib/visual-data'

const state = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))

import { CommunityVotePanel } from '@/components/community/community-vote-panel'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureCommunityInteractionTables(db)
  return db
}

function seed(db: ReturnType<typeof freshDb>) {
  db.insert(schema.contentItems).values([
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
    { id: 'a2', type: 'assistant_profile', slug: 'other', title: '另一助手', status: 'published', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.assistantProfiles).values([
    { contentId: 'a1', vendor: '甲厂商' },
    { contentId: 'a2', vendor: '乙厂商' },
  ]).run()
  db.insert(schema.assistantScores).values([
    { id: 's1', assistantId: 'a1', dimId: 'decision-quality', score: 91, evidence: '官方实测' },
    { id: 's2', assistantId: 'a2', dimId: 'decision-quality', score: 88, evidence: '官方实测' },
  ]).run()
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
}

async function officialOutputs(db: ReturnType<typeof freshDb>) {
  const scoresA = await getScoresForAssistant(db, 'a1')
  const scoresB = await getScoresForAssistant(db, 'a2')
  const series: VisualSeries[] = [
    { label: '公开助手', scores: Object.fromEntries(scoresA.map((s) => [s.dimId, s.score])) },
    { label: '另一助手', scores: Object.fromEntries(scoresB.map((s) => [s.dimId, s.score])) },
  ]
  return {
    scoreCard: renderToStaticMarkup(<ScoreCard scores={scoresA} demo={false} />),
    scoreMatrix: renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />),
    compare: parseCompareIds('helper,other', ['helper', 'other']),
    scores: db.select().from(schema.assistantScores).all(),
    dimensions: EVALUATION_DIMENSIONS.map((d) => d.id),
  }
}

describe('社区众测与官方评分物理隔离', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    seed(db)
  })

  it('写入众测数据不改变官方 ScoreCard 与对比矩阵输出，assistant_scores 行数与数值不变', async () => {
    const before = await officialOutputs(db)

    db.insert(schema.communityVotes).values([
      { id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 1, updatedAt: 1 },
      { id: 'v2', userId: 'u2', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 1, updatedAt: 1 },
    ]).run()

    const after = await officialOutputs(db)
    expect(after.scoreCard).toBe(before.scoreCard)
    expect(after.scoreMatrix).toBe(before.scoreMatrix)
    expect(after.compare).toEqual(before.compare)
    expect(after.scores).toEqual(before.scores)
    expect(after.scores.map((row) => row.score)).toEqual([91, 88])

    const panel = renderToStaticMarkup(await CommunityVotePanel({ assistantId: 'a1', user: null }))
    expect(panel).toContain('社区众测 · 非官方评分')
    expect(panel).toContain('4.5')
    expect(before.scoreCard).not.toContain('社区众测')
    expect(before.scoreMatrix).not.toContain('社区众测')
  })
})
