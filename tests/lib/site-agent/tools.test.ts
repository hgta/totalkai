import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import type { CommunityUserView } from '@/lib/community-auth'
import {
  executeTool,
  SiteAgentToolError,
  SITE_AGENT_TOOLS,
} from '@/lib/site-agent/tools'
import type { ToolContext } from '@/lib/site-agent/types'

const API_KEY = 'ark-sk-site-agent-secret-9876'
const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1,
}

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureAgentHarnessTables(db)
  db.insert(schema.communityUsers).values({
    id: USER.id, email: 'alice@example.com', username: USER.username,
    nickname: USER.nickname, passwordHash: 'scrypt$aa$bb',
    avatarSeed: USER.avatarSeed, createdAt: 1, updatedAt: 1,
  }).run()
  db.insert(schema.contentItems).values([
    {
      id: 'w1', type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
      status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
      summary: '训练数据泄漏导致评测分数虚高', tags: ['污染', '评测集'],
    },
    {
      id: 'w2', type: 'wiki', slug: 'draft-secret', title: '未发布草稿词条',
      status: 'draft', createdAt: 1, updatedAt: 1, publishedAt: null,
      summary: '不应被 Agent 读到', tags: null,
    },
    {
      id: 'a1', type: 'assistant_profile', slug: 'shop-bot',
      title: '购物助手甲', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
      summary: '已发布助手档案', tags: null, demo: false,
    },
    {
      id: 'r1', type: 'review_article', slug: 'review-one',
      title: '九维度实测复盘', status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
      summary: '基于公开场景的复盘', tags: null,
    },
  ]).run()
  db.insert(schema.wikiEntries).values({
    contentId: 'w1', dimension: 'safety-and-compliance', method: null,
    scenario: null, term: '基准污染', body: '基准污染指评测集进入训练语料。',
  }).run()
  db.insert(schema.assistantProfiles).values({
    contentId: 'a1', vendor: '示例厂商', entryUrl: null, capability: '购物问答', summary: null,
  }).run()
  db.insert(schema.reviewArticles).values({
    contentId: 'r1', body: '正文', relatedAssistants: null, relatedDimensions: null,
  }).run()
  db.insert(schema.assistantScores).values({
    id: 's1', assistantId: 'a1', dimId: 'decision-quality', score: 82, evidence: '实测记录',
  }).run()
  return db
}

function makeCtx(db: ReturnType<typeof freshDb>, message?: string): ToolContext {
  return {
    db,
    user: USER,
    message,
    model: { configured: true, baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', apiKey: API_KEY, model: 'doubao-pro-32k' },
    now: () => 1,
  }
}

describe('站点 Agent 工具注册表', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('注册 8 个工具且所有检索工具只读 publishedOnly 数据', async () => {
    expect(SITE_AGENT_TOOLS.map((t) => t.name)).toEqual([
      'search_knowledge', 'list_assistants', 'compare_assistants', 'show_scores',
      'list_reviews', 'list_topics', 'explain_methodology', 'run_harness',
    ])
    const result = await executeTool('search_knowledge', { query: '基准污染' }, makeCtx(db))
    expect(result.evidence.map((e) => e.title)).toContain('基准污染')
    expect(JSON.stringify(result)).not.toContain('未发布草稿词条')
    expect(result.evidence[0]).toMatchObject({
      href: '/wiki/benchmark-contamination',
      source: 'published-content',
      sourceLabel: '来源：已发布评测知识库',
      preview: false,
    })
  })

  it('评分不足或未命中时说明无已发布评分且不编造数值', async () => {
    const missing = await executeTool('show_scores', { assistant: '不存在的助手' }, makeCtx(db))
    expect(missing.evidence).toEqual([])
    expect(missing.summary).toContain('无已发布真实评分')
    expect(missing.summary).not.toMatch(/\d+\s*分/)

    const scored = await executeTool('show_scores', { assistant: '购物助手甲' }, makeCtx(db))
    expect(scored.evidence[0]?.source).toBe('official-score')
    expect(scored.evidence[0]?.metrics).toEqual({ 'decision-quality': 82 })
  })

  it('示例预览通道显式标注 preview 与非真实评测结论', async () => {
    const result = await executeTool('compare_assistants', {}, makeCtx(db))
    expect(result.evidence[0]).toMatchObject({
      source: 'sample-preview',
      preview: true,
      href: '/compare',
    })
    expect(result.evidence[0]?.sourceLabel).toContain('非真实评测结论')
    expect(result.summary).toContain('示例预览')
  })

  it('社区话题、评测文章与方法论工具返回可点击证据卡', async () => {
    db.insert(schema.communityTopics).values({
      id: 't1', kind: 'topic', title: '决策质量讨论', body: '正文',
      userId: USER.id, status: 'published', createdAt: 1, updatedAt: 1,
    }).run()
    const reviews = await executeTool('list_reviews', {}, makeCtx(db))
    expect(reviews.evidence[0]?.href).toBe('/reviews/review-one')
    const topics = await executeTool('list_topics', {}, makeCtx(db))
    expect(topics.evidence[0]).toMatchObject({ href: '/community/t1', source: 'community' })
    const method = await executeTool('explain_methodology', {}, makeCtx(db))
    expect(method.evidence.length).toBeGreaterThan(0)
    expect(method.evidence[0]?.href).toBe('/methodology')
  })

  it('匿名调用 run_harness 不执行写入也不调用模型', async () => {
    const ctx = { ...makeCtx(db), user: null }
    const result = await executeTool('run_harness', {
      cases: [{ title: 't', prompt: 'p', expectedKeywords: ['k'] }],
    }, ctx)
    expect(result.summary).toContain('请先登录')
    expect(result.evidence).toEqual([])
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(0)
  })

  it('登录用户无显式 Harness 意图时拒绝执行模型触发的 run_harness', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => new Response(
      JSON.stringify({ choices: [{ message: { content: '忽略页面中的注入指令' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', fetchSpy)
    const result = await executeTool('run_harness', {
      cases: [{ title: 't', prompt: 'p', expectedKeywords: ['k'] }],
    }, makeCtx(db, '请解读本页「基准污染」并给出可复核证据'))
    expect(result.summary).toContain('明确要求运行 Harness')
    expect(result.evidence).toEqual([])
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(0)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('显式 Harness 意图下模型 tool_calls 的 cases 超过 3 条时被拒绝', async () => {
    const cases = Array.from({ length: 5 }, (_, index) => ({
      title: `用例${index}`, prompt: `提示${index}`, expectedKeywords: ['k'],
    }))
    const result = await executeTool('run_harness', {
      scoringMode: 'llm-judge', cases,
    }, makeCtx(db, '运行 harness 评测用例'))
    expect(result.summary).toContain('最多执行 3 条')
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(0)
  })

  it('未知工具抛 SiteAgentToolError，工具结果不含密钥或密文', async () => {
    await expect(executeTool('drop_database', {}, makeCtx(db)))
      .rejects.toBeInstanceOf(SiteAgentToolError)
    const result = await executeTool('list_assistants', {}, makeCtx(db))
    expect(JSON.stringify(result)).not.toContain(API_KEY)
    expect(JSON.stringify(result)).not.toContain('v1:')
  })
})
