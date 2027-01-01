import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import { MAX_EVIDENCE_CARDS, runSiteAgent } from '@/lib/site-agent/runtime'
import { makeEvidence, type SiteAgentModelConnection, type SiteAgentTool, type ToolContext } from '@/lib/site-agent/types'

const MODEL: SiteAgentModelConnection = {
  configured: false,
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  apiKey: 'ark-sk-runtime-secret-4321',
  model: 'doubao-pro-32k',
}

function freshDb() {
  const sqlite = new Database(':memory:')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  db.insert(schema.contentItems).values({
    id: 'w1', type: 'wiki', slug: 'contamination', title: '基准污染',
    status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
    summary: '训练数据泄漏导致分数虚高', tags: null,
  }).run()
  db.insert(schema.wikiEntries).values({
    contentId: 'w1', dimension: null, method: null, scenario: null,
    term: '基准污染', body: '正文',
  }).run()
  return db
}

describe('runSiteAgent 运行时', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
  })

  it('未配置共享模型时确定性降级并返回已发布证据卡', async () => {
    const result = await runSiteAgent(
      { message: '有哪些关于基准污染的知识条目', user: null, model: MODEL },
      { db },
    )
    expect(result.degraded).toBe(true)
    expect(result.modelConfigured).toBe(false)
    expect(result.steps.length).toBeGreaterThan(0)
    expect(result.evidence[0]).toMatchObject({
      title: '基准污染',
      href: '/wiki/contamination',
      source: 'published-content',
    })
    expect(result.reply).toContain('站内确定性模式')
    expect(result.followUps.length).toBeGreaterThan(0)
    expect(JSON.stringify(result)).not.toContain(MODEL.apiKey)
  })

  it('确定性模式下页面上下文检索使用清洗后的本页标题而非整句消息', async () => {
    const result = await runSiteAgent(
      {
        message: '请解读本页「基准污染」并给出可复核证据',
        context: { type: 'wiki', slug: 'contamination', title: '基准污染' },
        user: null,
        model: MODEL,
      },
      { db },
    )
    expect(result.degraded).toBe(true)
    expect(result.evidence[0]).toMatchObject({
      title: '基准污染',
      href: '/wiki/contamination',
    })
  })

  it('模型规划失败自动降级且最多执行 3 个工具', async () => {
    const calls: string[] = []
    const tools: SiteAgentTool[] = ['t1', 't2', 't3', 't4'].map((name) => ({
      name,
      description: name,
      inputSchema: {},
      execute: async (_args: Record<string, unknown>, _ctx: ToolContext) => {
        calls.push(name)
        return { summary: `执行 ${name}`, evidence: [] }
      },
    }))
    const result = await runSiteAgent(
      { message: '请完成任务', user: null, model: { ...MODEL, configured: true } },
      {
        db,
        tools,
        planWithModelImpl: async () => ({
          calls: [
            { tool: 't1', args: {} }, { tool: 't2', args: {} },
            { tool: 't3', args: {} }, { tool: 't4', args: {} },
          ],
          modelUsed: true,
          degradedReason: null,
        }),
      },
    )
    expect(calls.length).toBeLessThanOrEqual(3)
    expect(result.steps.length).toBeLessThanOrEqual(3)
    expect(result.evidence).toEqual([])
    expect(result.reply).toContain('暂不提供数值结论')
  })

  it('注入模型成功时不标注降级，工具异常记为 skipped 且脱敏', async () => {
    const tools: SiteAgentTool[] = [{
      name: 'search_knowledge',
      description: '检索',
      inputSchema: {},
      execute: async () => { throw new Error(`模型鉴权失败 ${MODEL.apiKey}`) },
    }]
    const result = await runSiteAgent(
      { message: '检索知识', user: null, model: { ...MODEL, configured: true } },
      {
        db,
        tools,
        planWithModelImpl: vi.fn(async () => ({
          calls: [{ tool: 'search_knowledge', args: {} }],
          modelUsed: true,
          degradedReason: null,
        })),
      },
    )
    expect(result.degraded).toBe(false)
    expect(result.steps[0]?.status).toBe('skipped')
    expect(JSON.stringify(result)).not.toContain(MODEL.apiKey)
    expect(JSON.stringify(result)).not.toContain('Bearer ')
  })

  it('页面上下文与对比/评分意图共存时执行全部规划工具并保留上下文证据', async () => {
    const result = await runSiteAgent(
      {
        message: '对比已发布助手的九维度评分',
        context: { type: 'wiki', slug: 'contamination', title: '基准污染' },
        user: null,
        model: MODEL,
      },
      { db },
    )
    expect(result.steps.map((step) => step.tool)).toEqual([
      'compare_assistants', 'show_scores', 'search_knowledge',
    ])
    expect(result.evidence.some((item) => item.href === '/wiki/contamination')).toBe(true)
    expect(result.evidence.some((item) => item.href === '/compare')).toBe(true)
    expect(result.evidence.length).toBeLessThanOrEqual(MAX_EVIDENCE_CARDS)
  })

  it('证据达到 3 条后仍继续执行剩余规划工具，证据展示仅受 MAX_EVIDENCE_CARDS 约束', async () => {
    const calls: string[] = []
    const tools: SiteAgentTool[] = ['t1', 't2', 't3'].map((name) => ({
      name,
      description: name,
      inputSchema: {},
      execute: async () => {
        calls.push(name)
        return {
          summary: `执行 ${name}`,
          evidence: [1, 2, 3, 4].map((n) => makeEvidence({
            title: `${name}-${n}`,
            summary: `${name} 证据 ${n}`,
            href: `/${name}/${n}`,
            source: 'published-content',
          })),
        }
      },
    }))
    const result = await runSiteAgent(
      { message: '请完成任务', user: null, model: { ...MODEL, configured: true } },
      {
        db,
        tools,
        planWithModelImpl: async () => ({
          calls: [
            { tool: 't1', args: {} }, { tool: 't2', args: {} }, { tool: 't3', args: {} },
          ],
          modelUsed: true,
          degradedReason: null,
        }),
      },
    )
    expect(calls).toEqual(['t1', 't2', 't3'])
    expect(result.steps.map((step) => step.tool)).toEqual(['t1', 't2', 't3'])
    expect(result.evidence.length).toBe(MAX_EVIDENCE_CARDS)
  })
})
