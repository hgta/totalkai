import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureCommunityInteractionTables, ensureCommunityTables } from '@/lib/db/migrate'
import type { CommunityUserView } from '@/lib/community-auth'

const state = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))

import { CommunityVotePanel } from '@/components/community/community-vote-panel'

const ALICE: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1', bio: '', createdAt: 1_700_000_000_000,
}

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
  db.insert(schema.communityUsers).values([
    { id: 'u1', email: 'alice@example.com', username: 'alice_01', nickname: '爱丽丝', passwordHash: 'h', avatarSeed: 'u1', createdAt: 1, updatedAt: 1 },
    { id: 'u2', email: 'bob@example.com', username: 'bob_01', nickname: '鲍勃', passwordHash: 'h', avatarSeed: 'u2', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.contentItems).values([
    { id: 'a1', type: 'assistant_profile', slug: 'helper', title: '公开助手', status: 'published', createdAt: 1, updatedAt: 1 },
  ]).run()
  db.insert(schema.communityVotes).values([
    { id: 'v1', userId: 'u1', assistantId: 'a1', dimId: 'decision-quality', score: 5, createdAt: 1, updatedAt: 1 },
    { id: 'v2', userId: 'u2', assistantId: 'a1', dimId: 'decision-quality', score: 4, createdAt: 1, updatedAt: 1 },
  ]).run()
}

describe('独立众测区块', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    seed(db)
  })

  it('众测区块显示非官方标注、均分、票数、分布与 1–5 控件，未登录见登录引导', async () => {
    const html = renderToStaticMarkup(await CommunityVotePanel({ assistantId: 'a1', user: null }))
    expect(html).toContain('社区众测 · 非官方评分')
    expect(html).toContain('决策质量')
    expect(html).toContain('href="/login"')
    expect(html).toContain('登录后参与众测')
    expect(html).toContain('>4.5<')
    expect(html).toContain('2 票')
    // distribution[score - 1]：下标 3 对应 4 分、下标 4 对应 5 分
    expect(html).toContain('4 分 1 票')
    expect(html).toContain('5 分 1 票')
    expect(html).not.toContain('1 分 1 票')
    expect(html).toContain('rounded-panel border border-surface-border bg-surface-card')
    expect(html).not.toContain('<button')
  })

  it('登录用户看到 1–5 按钮、当前票高亮与撤销按钮，并保持 token 与触控尺寸', async () => {
    const html = renderToStaticMarkup(await CommunityVotePanel({ assistantId: 'a1', user: ALICE }))
    expect(html).toContain('社区众测 · 非官方评分')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('撤销')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-ring')
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(html).not.toMatch(/slate-/)
  })
})
