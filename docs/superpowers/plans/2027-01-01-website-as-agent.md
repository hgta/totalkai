---
change: website-as-agent
design-doc: docs/superpowers/specs/2027-01-01-website-as-agent-design.md
base-ref: c4fa917
archived-with: 2027-01-01-website-as-agent
---

# 整个网站即评测 Agent · 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 逐 Task 执行。步骤以 checkbox（`- [ ]`）标记。
>
> **提交纪律：** 每个 Task 结束必须本地提交；implementer **不得勾选** `openspec/changes/website-as-agent/tasks.md` 或本计划中的任何 checkbox，勾选由验收阶段统一完成。每步的 `- [ ] T<n>-S<m>` 为本计划唯一 checkbox 文本。

**Goal:** 将 totalk.ai 重构为「整个网站即评测 Agent」：首页首屏为 Agent 工作台，全站导航抽屉与内容页上下文可唤起 Agent，站内已发布内容、对比、方法论、社区与 harness 作为 Agent 的只读证据工具，站长在 `/admin/agent` 一次配置火山引擎或 OpenAI 兼容共享模型。

**Architecture:** 纯内核 + 可注入依赖的 `lib/site-agent/*`（types / tools / prompts / planner / rate-limit / runtime），由 `app/api/site-agent` 与 `askSiteAgentAction` 对外提供对话；服务端从 `agent_model_connections` 读取 `owner_user_id IS NULL` 的共享连接并解密密钥，仅向前端返回 `modelConfigured` 与末 4 位掩码。模型不可用时按确定性规则引擎降级，回答强制绑定证据卡。

**Tech Stack:** Next.js 15.5.28 App Router / React 19 / TypeScript strict / Vitest 2（node 环境，`renderToStaticMarkup`）/ Drizzle + better-sqlite3 / Tailwind token（`tailwind.config.ts`）/ 既有 zod 4。**运行时依赖固定 6 项，禁止任何新增运行时依赖与数据库表。**

## 全局约束（每个 Task 隐式继承）

- 零新增运行时依赖（`package.json` dependencies 恒为 `better-sqlite3`、`drizzle-orm`、`next`、`react`、`react-dom`、`zod`）；零新增数据库表与迁移文件（复用 `0004` 三表）。
- 不改 `lib/queries.ts` 的 `publishedOnly()`、`lib/admin-session.ts` 管理员鉴权、`lib/community-moderation.ts` 社区审核与 `assistant_scores` 官方评分/榜单；所有检索只读已发布数据。
- API Key 仅服务端内存解密使用；任何页面、RSC props、API/Server Action 响应只含 `modelConfigured` 与 `maskApiKey()` 掩码，绝不含完整密钥或 `v1:` 密文。
- 匿名仅可使用只读 Agent 工具（IP 固定窗口 10 次/60 秒，键上限 5000）；`run_harness` 与共享连接配置要求登录/管理员。
- 视觉与可访问性沿用「前沿数据编辑部」token，不使用 `text-white` / `bg-white` / `border-white` / 字面色值，交互控件保持 `min-h-11` 与 `focus-ring`。
- TDD 顺序强制：先写失败测试 → 运行确认失败 → 写最小实现 → 运行确认通过 → 本地提交。所有测试注入依赖，无真实外网调用。
- 每个 Task 的验证命令均须包含适用的 `npm test -- <测试文件>`、`npm run lint`、`npm run typecheck`；`npm run build` 至少在 Task 10 全量执行，新增路由/页面的 Task 4、5、6、9 也须执行。
- 基线（HEAD `c4fa917`）：`npm run lint`、`npm run typecheck`、`npm test` 全绿（89 files / 441 tests）；`npx openspec validate website-as-agent --strict` 通过。

## 文件结构与职责

| 文件 | 职责 |
| --- | --- |
| `lib/site-agent/types.ts` | `AgentEvidence`、`AgentStep`、`SiteAgentInput`、`SiteAgentResponse`、`SiteAgentTool`、`makeEvidence` 与来源标签 |
| `lib/site-agent/tools.ts` | `SITE_AGENT_TOOLS`（8 个工具）与 `executeTool`，仅读已发布内容；`run_harness` 登录门禁 |
| `lib/site-agent/prompts.ts` | 「前沿数据编辑部」系统提示词与证据/防臆造约束 |
| `lib/site-agent/planner.ts` | `planDeterministic` 规则降级、`planWithModel` OpenAI 兼容 tools function-calling（注入 `fetchImpl`） |
| `lib/site-agent/rate-limit.ts` | 匿名 IP 固定窗口限流（10/60s，键上限 5000，惰性清理） |
| `lib/site-agent/runtime.ts` | `runSiteAgent(input, deps)`：≤3 轮规划、≤3 次工具调用、上下文裁剪、无证据不给数值 |
| `app/api/site-agent/service.ts` / `route.ts` / `actions.ts` | `handleSiteAgentTurn`、`POST /api/site-agent`、`askSiteAgentAction` |
| `app/admin/(protected)/agent/*` | 受现有 `app/admin/(protected)/layout.tsx` 保护的共享模型配置页与 Actions，并保留 Harness 运行历史 |
| `app/agent/page.tsx` | 普通访客重定向 `/`、管理员重定向 `/admin/agent`；`app/agent/actions.ts` 不变 |
| `components/site-agent/*` | `evidence-card`、`workspace`、`events`、`drawer`、`ask-this-page-button` |
| `app/page.tsx`、`components/home/editorial-home.tsx`、`components/site-header.tsx`、`app/about/page.tsx` | 首页工作台、数据概览带、全局抽屉入口与说明同步 |
| `tests/lib/site-agent/*`、`tests/app/{site-agent-api,admin-agent-page,agent-page}.test.*`、`tests/components/site-agent-*.test.tsx` | 全部新增/更新测试 |

## OpenSpec 映射总览

| Task | 唯一 checkbox 文本 | `openspec/changes/website-as-agent/tasks.md` |
| --- | --- | --- |
| 1 | `- [x] T1 · 1.1 站内工具注册表与证据卡模型` | 1.1 |
| 2 | `- [x] T2 · 1.2 系统提示词与确定性/模型规划器` | 1.2 |
| 3 | `- [x] T3 · 1.2/1.3 匿名 IP 限流与运行时降级主入口` | 1.2、1.3 |
| 4 | `- [x] T4 · 2.1 /api/site-agent 对话接口与 askSiteAgentAction` | 2.1 |
| 5 | `- [x] T5 · 2.2 /admin/agent 管理员共享模型配置` | 2.2 |
| 6 | `- [x] T6 · 2.3 /agent 收敛重定向并保留运行历史` | 2.3 |
| 7 | `- [x] T7 · 3.1 首页 Agent 工作台与证据卡` | 3.1 |
| 8 | `- [x] T8 · 3.2 全局 Agent 抽屉与内容页上下文注入` | 3.2 |
| 9 | `- [x] T9 · 3.2/3.3 首页、导航、关于页接入与测试同步` | 3.2、3.3 |
| 10 | `- [x] T10 · 4.1 全量验证与安全门禁` | 4.1（4.2 属发布负责人部署动作，非代码 Task） |

archived-with: 2027-01-01-website-as-agent
---

### Task 1：T1 · 1.1 站内工具注册表与证据卡模型

- [x] T1 · 1.1 站内工具注册表与证据卡模型

**Files:**
- Create: `lib/site-agent/types.ts`
- Create: `lib/site-agent/tools.ts`
- Test: `tests/lib/site-agent/tools.test.ts`
- Scope: 仅 `lib/site-agent/` 类型与工具模块（8 个工具 + `executeTool`）。

**Interfaces:**
- Consumes: `lib/queries.ts`（`listWikiEntries`、`listAssistantProfiles`、`listReviewArticles`、`getScoresForAssistant`）；`lib/community-queries.ts`（`listLatestPublishedTopics`）；`lib/visual-page-data.ts`（`loadPublishedVisualData`）；`lib/agent/{harness,queries,validation}.ts`；`lib/content-href.ts`；`lib/evaluation-dimensions.ts`。
- Produces: `AgentEvidence`、`AgentStep`、`SiteAgentPageContext`、`SiteAgentModelConnection`、`SiteAgentInput`、`SiteAgentResponse`、`ToolResult`、`ToolContext`、`SiteAgentTool`、`EVIDENCE_SOURCE_LABEL`、`makeEvidence`、`SITE_AGENT_TOOLS`、`SiteAgentToolError`、`executeTool(toolName, args, ctx, registry = SITE_AGENT_TOOLS)`。

- [x] **T1-S1：写失败测试**

`tests/lib/site-agent/tools.test.ts`：
```ts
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

function makeCtx(db: ReturnType<typeof freshDb>): ToolContext {
  return {
    db,
    user: USER,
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

  it('未知工具抛 SiteAgentToolError，工具结果不含密钥或密文', async () => {
    await expect(executeTool('drop_database', {}, makeCtx(db)))
      .rejects.toBeInstanceOf(SiteAgentToolError)
    const result = await executeTool('list_assistants', {}, makeCtx(db))
    expect(JSON.stringify(result)).not.toContain(API_KEY)
    expect(JSON.stringify(result)).not.toContain('v1:')
  })
})
```

- [x] **T1-S2：运行测试确认失败**

Run: `npm test -- tests/lib/site-agent/tools.test.ts`
Expected: FAIL（Cannot find module ` '@/lib/site-agent/tools'` 或 `types.ts`）。

- [x] **T1-S3：写最小实现**

`lib/site-agent/types.ts`：
```ts
import type { CommunityUserView } from '@/lib/community-auth'
import type { AppDb } from '@/lib/db/client'

export type AgentEvidenceSource =
  | 'published-content'
  | 'official-score'
  | 'sample-preview'
  | 'community'
  | 'harness'

export const EVIDENCE_SOURCE_LABEL: Record<AgentEvidenceSource, string> = {
  'published-content': '来源：已发布评测知识库',
  'official-score': '来源：官方评分',
  'sample-preview': '来源：示例预览 · 非真实评测结论',
  community: '来源：社区已发布话题',
  harness: '来源：个人 Harness 运行',
}

export interface AgentEvidence {
  title: string
  summary: string
  href: string
  source: AgentEvidenceSource
  sourceLabel: string
  preview: boolean
  metrics?: Record<string, string | number>
}

export interface AgentStep {
  tool: string
  label: string
  status: 'done' | 'skipped'
  detail: string
}

export interface SiteAgentPageContext {
  type: string
  slug?: string
  title?: string
}

/** 服务端内部解密后的模型参数，仅存在于服务端内存。 */
export interface SiteAgentModelConnection {
  configured: boolean
  baseUrl: string
  apiKey: string
  model: string
}

export interface SiteAgentInput {
  message: string
  context?: SiteAgentPageContext
  user: CommunityUserView | null
  model: SiteAgentModelConnection
  now?: () => number
}

export interface SiteAgentResponse {
  reply: string
  steps: AgentStep[]
  evidence: AgentEvidence[]
  followUps: string[]
  degraded: boolean
  modelConfigured: boolean
}

export interface ToolResult {
  summary: string
  evidence: AgentEvidence[]
}

export interface ToolContext {
  db: AppDb
  user: CommunityUserView | null
  model: SiteAgentModelConnection
  now: () => number
}

export interface SiteAgentTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  execute: (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>
}

export function makeEvidence(
  input: Omit<AgentEvidence, 'sourceLabel' | 'preview'> & { preview?: boolean },
): AgentEvidence {
  return {
    ...input,
    sourceLabel: EVIDENCE_SOURCE_LABEL[input.source],
    preview: input.preview ?? input.source === 'sample-preview',
  }
}
```

`lib/site-agent/tools.ts`：
```ts
import { executeHarness } from '@/lib/agent/harness'
import { createRunWithItems, listRunsForUser } from '@/lib/agent/queries'
import { parseRunInput } from '@/lib/agent/validation'
import { listLatestPublishedTopics } from '@/lib/community-queries'
import { contentItemHref } from '@/lib/content-href'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { getScoresForAssistant, listAssistantProfiles, listReviewArticles, listWikiEntries } from '@/lib/queries'
import { loadPublishedVisualData } from '@/lib/visual-page-data'
import { makeEvidence, type SiteAgentTool, type ToolContext, type ToolResult } from './types'

export const MAX_TOOL_EVIDENCE = 5

export class SiteAgentToolError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SiteAgentToolError'
  }
}

function textArg(args: Record<string, unknown>, key: string): string {
  const value = args[key]
  return typeof value === 'string' ? value.trim() : ''
}

function matches(query: string, fields: Array<string | null | undefined>): boolean {
  if (!query) {
    return true
  }
  const needle = query.toLowerCase()
  return fields.some((field) => (field ?? '').toLowerCase().includes(needle))
}

const searchKnowledgeTool: SiteAgentTool = {
  name: 'search_knowledge',
  description: '按关键词检索已发布评测知识库词条，返回标题、摘要与可点击链接',
  inputSchema: {
    type: 'object',
    properties: { query: { type: 'string' }, limit: { type: 'number' } },
  },
  async execute(args, ctx) {
    const query = textArg(args, 'query')
    const requested = Number(args.limit)
    const limit = Number.isFinite(requested) && requested > 0
      ? Math.min(MAX_TOOL_EVIDENCE, Math.floor(requested))
      : MAX_TOOL_EVIDENCE
    const entries = await listWikiEntries(ctx.db)
    const hits = entries
      .filter((entry) => matches(query, [entry.title, entry.summary, entry.body, entry.tags?.join(' ')]))
      .slice(0, limit)
    return {
      summary: hits.length > 0
        ? `检索到 ${hits.length} 条已发布知识条目：${hits.map((item) => item.title).join('、')}。`
        : '当前没有匹配的已发布知识条目。',
      evidence: hits.map((entry) => makeEvidence({
        title: entry.title,
        summary: entry.summary ?? '详见词条正文。',
        href: contentItemHref(entry),
        source: 'published-content',
        preview: entry.demo === true,
      })),
    }
  },
}

const listAssistantsTool: SiteAgentTool = {
  name: 'list_assistants',
  description: '列出已发布 AI 购物助手档案与厂商信息',
  inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
  async execute(args, ctx) {
    const profiles = await listAssistantProfiles(ctx.db)
    const hits = profiles
      .filter((p) => matches(textArg(args, 'query'), [p.title, p.vendor, p.capability, p.summary]))
      .slice(0, MAX_TOOL_EVIDENCE)
    return {
      summary: hits.length > 0
        ? `已发布助手档案：${hits.map((p) => p.title).join('、')}。`
        : '当前没有匹配的已发布助手档案。',
      evidence: hits.map((p) => makeEvidence({
        title: p.title,
        summary: p.vendor ? `厂商：${p.vendor}；${p.summary ?? '详见助手档案'}` : (p.summary ?? '详见助手档案'),
        href: contentItemHref(p),
        source: 'published-content',
        preview: p.demo === true,
      })),
    }
  },
}

const compareAssistantsTool: SiteAgentTool = {
  name: 'compare_assistants',
  description: '比较已发布助手的九维度数据；真实评分不足时明确标注示例预览',
  inputSchema: { type: 'object', properties: { slugs: { type: 'array', items: { type: 'string' } } } },
  async execute(_args, ctx) {
    const visual = await loadPublishedVisualData(ctx.db)
    const labels = visual.series.map((item) => item.label).join('、')
    const source = visual.preview ? 'sample-preview' : 'official-score'
    return {
      summary: visual.preview
        ? `当前真实评分不足，以下为示例预览（非真实评测结论）：${labels || '暂无可比较助手'}。`
        : `已按九维度对比已发布真实评分：${labels}。`,
      evidence: [makeEvidence({
        title: visual.preview ? '示例预览 · 九维度对比' : '已发布评分 · 九维度对比',
        summary: labels || '暂无可比较助手',
        href: '/compare',
        source,
        preview: visual.preview,
      })],
    }
  },
}

const showScoresTool: SiteAgentTool = {
  name: 'show_scores',
  description: '查询指定已发布助手的官方评分；无已发布评分时不提供数值',
  inputSchema: { type: 'object', properties: { assistant: { type: 'string' }, query: { type: 'string' } } },
  async execute(args, ctx) {
    const query = textArg(args, 'assistant') || textArg(args, 'query')
    const profiles = await listAssistantProfiles(ctx.db)
    const target = profiles.find((p) => matches(query, [p.title, p.slug, p.vendor]))
    if (!target) {
      return { summary: '当前没有匹配的已发布助手档案，无法提供官方评分。', evidence: [] }
    }
    const rows = await getScoresForAssistant(ctx.db, target.id)
    const valid = target.demo === true
      ? []
      : rows.filter((row) => row.dimId != null && typeof row.score === 'number' && Number.isFinite(row.score))
    if (valid.length === 0) {
      return {
        summary: `「${target.title}」当前无已发布真实评分，请查看已发布内容或示例预览，不提供推测分数。`,
        evidence: [makeEvidence({
          title: target.title,
          summary: target.summary ?? '暂无已发布真实评分',
          href: contentItemHref(target),
          source: 'published-content',
          preview: target.demo === true,
        })],
      }
    }
    const metrics: Record<string, number> = {}
    for (const row of valid) {
      metrics[row.dimId!] = row.score!
    }
    return {
      summary: `「${target.title}」已发布 ${valid.length} 项维度评分，详见证据卡。`,
      evidence: [makeEvidence({
        title: `${target.title} · 官方评分`,
        summary: '维度分值取自已发布官方评分表。',
        href: contentItemHref(target),
        source: 'official-score',
        metrics,
      })],
    }
  },
}

const listReviewsTool: SiteAgentTool = {
  name: 'list_reviews',
  description: '列出已发布评测文章',
  inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
  async execute(args, ctx) {
    const articles = await listReviewArticles(ctx.db)
    const hits = articles
      .filter((item) => matches(textArg(args, 'query'), [item.title, item.summary]))
      .slice(0, MAX_TOOL_EVIDENCE)
    return {
      summary: hits.length > 0
        ? `已发布评测文章：${hits.map((item) => item.title).join('、')}。`
        : '当前没有匹配的已发布评测文章。',
      evidence: hits.map((item) => makeEvidence({
        title: item.title,
        summary: item.summary ?? '详见评测文章。',
        href: contentItemHref(item),
        source: 'published-content',
        preview: item.demo === true,
      })),
    }
  },
}

const listTopicsTool: SiteAgentTool = {
  name: 'list_topics',
  description: '列出社区已发布话题（先审后显，非官方评分）',
  inputSchema: { type: 'object', properties: {} },
  async execute(_args, ctx) {
    const topics = await listLatestPublishedTopics(ctx.db, MAX_TOOL_EVIDENCE)
    return {
      summary: topics.length > 0
        ? `社区已发布话题：${topics.map((topic) => topic.title).join('、')}（社区众测非官方评分）。`
        : '当前暂无已发布社区话题。',
      evidence: topics.map((topic) => makeEvidence({
        title: topic.title,
        summary: topic.body.slice(0, 120),
        href: `/community/${topic.id}`,
        source: 'community',
      })),
    }
  },
}

const explainMethodologyTool: SiteAgentTool = {
  name: 'explain_methodology',
  description: '解释九维度评测方法论与每一维度的评分口径和证据要求',
  inputSchema: { type: 'object', properties: {} },
  async execute(_args, _ctx) {
    return {
      summary: `评测方法论覆盖 ${EVALUATION_DIMENSIONS.length} 个维度：${EVALUATION_DIMENSIONS.map((d) => d.name).join('、')}。`,
      evidence: EVALUATION_DIMENSIONS.map((dim) => makeEvidence({
        title: `${dim.name} · 评分口径`,
        summary: dim.criteria,
        href: `/wiki?dimension=${dim.id}`,
        source: 'published-content',
        metrics: { evidence: dim.evidence },
      })),
    }
  },
}

const runHarnessTool: SiteAgentTool = {
  name: 'run_harness',
  description: '登录用户执行自建 Harness 评测用例；匿名仅返回登录引导',
  inputSchema: {
    type: 'object',
    properties: {
      scoringMode: { type: 'string', enum: ['keyword', 'llm-judge'] },
      cases: { type: 'array', items: { type: 'object' } },
    },
  },
  async execute(args, ctx) {
    if (!ctx.user) {
      return {
        summary: '请先登录后让 Agent 执行 Harness；未登录时只提供站内只读检索。',
        evidence: [],
      }
    }
    if (!Array.isArray(args.cases) || args.cases.length === 0) {
      const runs = listRunsForUser(ctx.db, ctx.user.id, 5)
      return {
        summary: runs.length > 0
          ? `你已有 ${runs.length} 条 Harness 运行记录，最近一次通过率 ${runs[0]!.passRate}%。`
          : '你还没有 Harness 运行记录；提供用例后可由 Agent 执行。',
        evidence: runs.map((run) => makeEvidence({
          title: `Harness 运行 · ${run.connectionName}`,
          summary: `通过率 ${run.passRate}% · 平均分 ${run.averageScore}`,
          href: '/agent',
          source: 'harness',
          metrics: { passRate: run.passRate, averageScore: run.averageScore },
        })),
      }
    }
    if (!ctx.model.configured) {
      return {
        summary: '站长尚未配置全站共享模型，暂不能执行 Harness；请先查看已发布评测内容。',
        evidence: [],
      }
    }
    const parsed = parseRunInput({
      connectionId: 'site-agent-shared',
      scoringMode: args.scoringMode ?? 'keyword',
      cases: args.cases,
    })
    if (!parsed.success) {
      return { summary: 'Harness 用例格式不正确，请提供标题、提示词与预期关键词。', evidence: [] }
    }
    const result = await executeHarness({
      connection: { baseUrl: ctx.model.baseUrl, apiKey: ctx.model.apiKey, model: ctx.model.model },
      scoringMode: parsed.data.scoringMode,
      cases: parsed.data.cases,
    })
    createRunWithItems(ctx.db, {
      userId: ctx.user.id,
      connectionId: 'site-agent-shared',
      connectionName: '全站共享模型',
      scoringMode: parsed.data.scoringMode,
      result,
    })
    return {
      summary: `Harness 执行完成：共 ${result.total} 条，通过率 ${result.passRate}%，平均分 ${result.averageScore}。`,
      evidence: [makeEvidence({
        title: '个人 Harness 运行记录',
        summary: `通过率 ${result.passRate}% · 平均分 ${result.averageScore}`,
        href: '/agent',
        source: 'harness',
        metrics: { passRate: result.passRate, averageScore: result.averageScore },
      })],
    }
  },
}

export const SITE_AGENT_TOOLS: readonly SiteAgentTool[] = [
  searchKnowledgeTool,
  listAssistantsTool,
  compareAssistantsTool,
  showScoresTool,
  listReviewsTool,
  listTopicsTool,
  explainMethodologyTool,
  runHarnessTool,
]

export async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
  registry: readonly SiteAgentTool[] = SITE_AGENT_TOOLS,
): Promise<ToolResult> {
  const tool = registry.find((candidate) => candidate.name === toolName)
  if (!tool) {
    throw new SiteAgentToolError(`未知工具：${toolName}`)
  }
  return tool.execute(args, ctx)
}
```
并删除 `TOOL_BY_NAME`。

- [x] **T1-S4：运行测试确认通过**

Run: `npm test -- tests/lib/site-agent/tools.test.ts && npm run lint && npm run typecheck`
Expected: PASS（7 tests）；lint 与 typecheck 无报错。

- [x] **T1-S5：本地提交（不勾选 checkbox）**

```bash
git add lib/site-agent/types.ts lib/site-agent/tools.ts tests/lib/site-agent/tools.test.ts
git commit -m "feat(site-agent): add evidence types and published-only tool registry"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 2：T2 · 1.2 系统提示词与确定性/模型规划器

- [x] T2 · 1.2 系统提示词与确定性/模型规划器

**Files:**
- Create: `lib/site-agent/prompts.ts`
- Create: `lib/site-agent/planner.ts`
- Test: `tests/lib/site-agent/planner.test.ts`
- Scope: 仅 `lib/site-agent/` 提示词与规划模块；不修改 `lib/agent/client.ts`。

**Interfaces:**
- Consumes: `SITE_AGENT_TOOLS`（Task 1）、`resolveChatCompletionsUrl`（`lib/agent/providers.ts`）、`SiteAgentModelConnection` / `SiteAgentPageContext`（Task 1）。
- Produces: `SITE_AGENT_SYSTEM_PROMPT`、`MAX_TOOL_CALLS`、`PlannedToolCall`、`PlanResult`、`ModelPlannerDeps`、`planDeterministic(message, context?)`、`planWithModel({ message, context, model }, deps?)`。

- [x] **T2-S1：写失败测试**

`tests/lib/site-agent/planner.test.ts`：
```ts
import { describe, expect, it, vi } from 'vitest'
import { MAX_TOOL_CALLS, planDeterministic, planWithModel } from '@/lib/site-agent/planner'
import { SITE_AGENT_SYSTEM_PROMPT } from '@/lib/site-agent/prompts'
import type { SiteAgentModelConnection } from '@/lib/site-agent/types'

const MODEL: SiteAgentModelConnection = {
  configured: true,
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  apiKey: 'ark-sk-planner-secret-1234',
  model: 'doubao-pro-32k',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('站点 Agent 规划器', () => {
  it('确定性规则按意图选择工具并限制调用数', () => {
    const plan = planDeterministic('有哪些关于基准污染的知识条目？')
    expect(plan.modelUsed).toBe(false)
    expect(plan.calls[0]?.tool).toBe('search_knowledge')
    expect(plan.calls[0]?.args.query).toContain('基准污染')
    expect(plan.calls.length).toBeLessThanOrEqual(MAX_TOOL_CALLS)

    expect(planDeterministic('对比助手的九维度评分').calls.map((c) => c.tool))
      .toContain('compare_assistants')
    expect(planDeterministic('运行 harness 评测用例').calls.map((c) => c.tool))
      .toContain('run_harness')
  })

  it('带入知识库页面上下文并注入检索调用', () => {
    const plan = planDeterministic('这个说法可靠吗', {
      type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
    })
    expect(plan.calls.some((c) => c.tool === 'search_knowledge')).toBe(true)
  })

  it('模型返回合法 tool_calls 时按模型规划执行且提示词包含证据约束', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => jsonResponse({
      choices: [{
        message: {
          tool_calls: [{
            id: 'call_1',
            type: 'function',
            function: { name: 'show_scores', arguments: '{"assistant":"购物助手甲"}' },
          }],
        },
      }],
    }))
    const plan = await planWithModel(
      { message: '购物助手甲得分多少', model: MODEL },
      { fetchImpl: fetchSpy },
    )
    expect(plan.modelUsed).toBe(true)
    expect(plan.degradedReason).toBeNull()
    expect(plan.calls).toEqual([{ tool: 'show_scores', args: { assistant: '购物助手甲' } }])
    const [url, init] = fetchSpy.mock.calls[0] ?? []
    expect(url).toBe('https://ark.cn-beijing.volces.com/api/v3/chat/completions')
    const body = JSON.parse(String(init?.body)) as {
      messages: Array<{ role: string; content: string }>
      tools: Array<{ function: { name: string } }>
    }
    expect(body.messages[0]?.content).toBe(SITE_AGENT_SYSTEM_PROMPT)
    expect(body.messages[1]?.content).toContain('购物助手甲得分多少')
    expect(body.tools.map((t) => t.function.name)).toContain('search_knowledge')
    expect(String(init?.headers)).not.toContain('v1:')
  })

  it('模型未配置、返回错误或无工具调用时自动降级且不泄露密钥', async () => {
    const unconfigured = await planWithModel({
      message: '评测方法论是什么',
      model: { ...MODEL, configured: false },
    })
    expect(unconfigured.modelUsed).toBe(false)
    expect(unconfigured.degradedReason).toBe('共享模型未配置')

    const failed = await planWithModel(
      { message: '评测方法论是什么', model: MODEL },
      { fetchImpl: vi.fn<typeof fetch>(async () => jsonResponse({ error: 'bad key' }, 401)) },
    )
    expect(failed.modelUsed).toBe(false)
    expect(failed.degradedReason).toContain('确定性模式')
    expect(JSON.stringify(failed)).not.toContain(MODEL.apiKey)

    const empty = await planWithModel(
      { message: '评测方法论是什么', model: MODEL },
      { fetchImpl: vi.fn<typeof fetch>(async () => jsonResponse({ choices: [{ message: { content: '你好' } }] })) },
    )
    expect(empty.modelUsed).toBe(false)
    expect(empty.calls[0]?.tool).toBeTruthy()
  })
})
```

- [x] **T2-S2：运行测试确认失败**

Run: `npm test -- tests/lib/site-agent/planner.test.ts`
Expected: FAIL（Cannot find module ` '@/lib/site-agent/planner'`）。

- [x] **T2-S3：写最小实现**

`lib/site-agent/prompts.ts`：
```ts
export const SITE_AGENT_SYSTEM_PROMPT = [
  '你是 totalk.ai「前沿数据编辑部」的中文 AI 购物助手评测顾问。',
  '必须基于站内工具返回的证据卡回答，并逐条区分来源：已发布评测知识库 / 官方评分 / 示例预览 / 社区话题 / 个人 Harness。',
  '严格区分示例预览与真实评分，禁止把示例预览表述为真实评测结论。',
  '没有已发布评分证据时，明确说明当前无已发布评分，禁止臆造任何数值分数。',
  '回答使用简体中文，简洁、可复核，并给出 1–3 个后续追问建议。',
].join('\n')
```

`lib/site-agent/planner.ts`：
```ts
import { resolveChatCompletionsUrl } from '@/lib/agent/providers'
import { SITE_AGENT_TOOLS } from './tools'
import { SITE_AGENT_SYSTEM_PROMPT } from './prompts'
import type { SiteAgentModelConnection, SiteAgentPageContext } from './types'

export const MAX_TOOL_CALLS = 3

export interface PlannedToolCall {
  tool: string
  args: Record<string, unknown>
}

export interface PlanResult {
  calls: PlannedToolCall[]
  modelUsed: boolean
  degradedReason: string | null
}

export interface ModelPlannerDeps {
  fetchImpl?: typeof fetch
}

export const SITE_AGENT_TOOL_SCHEMAS = SITE_AGENT_TOOLS.map((tool) => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.inputSchema,
  },
}))

const INTENT_RULES: Array<{ tool: string; pattern: RegExp }> = [
  { tool: 'run_harness', pattern: /(运行|执行|跑).*(harness|评测用例|用例)/i },
  { tool: 'search_knowledge', pattern: /(基准污染|污染|知识|词条|概念|定义|什么是|有哪些关于)/ },
  { tool: 'compare_assistants', pattern: /(对比|比较|横向|区别|差异)/ },
  { tool: 'show_scores', pattern: /(评分|得分|分数|打几分|官方分)/ },
  { tool: 'list_reviews', pattern: /(评测文章|文章|深度评测|报告)/ },
  { tool: 'list_topics', pattern: /(社区|话题|讨论|众测|提问)/ },
  { tool: 'explain_methodology', pattern: /(方法论|维度|口径|指标|怎么评|怎么算)/ },
  { tool: 'list_assistants', pattern: /(助手|档案|厂商)/ },
]

function intentArgs(tool: string, message: string): Record<string, unknown> {
  const query = message.slice(0, 80)
  if (tool === 'search_knowledge') {
    return { query, limit: 5 }
  }
  if (tool === 'list_assistants') {
    return { query }
  }
  if (tool === 'show_scores') {
    return { assistant: query }
  }
  if (tool === 'run_harness') {
    return { cases: [] }
  }
  return {}
}

export function planDeterministic(
  message: string,
  context?: SiteAgentPageContext,
): PlanResult {
  const text = message.trim()
  const calls: PlannedToolCall[] = []
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(text)) {
      calls.push({ tool: rule.tool, args: intentArgs(rule.tool, text) })
    }
  }
  if (calls.length === 0) {
    calls.push({ tool: 'search_knowledge', args: { query: text.slice(0, 80), limit: 5 } })
    calls.push({ tool: 'explain_methodology', args: {} })
  }
  if (context?.slug && !calls.some((call) => call.tool === 'search_knowledge')) {
    calls.unshift({ tool: 'search_knowledge', args: { query: context.slug.replace(/-/g, ' '), limit: 3 } })
  }
  return { calls: calls.slice(0, MAX_TOOL_CALLS), modelUsed: false, degradedReason: null }
}

function buildUserContent(message: string, context?: SiteAgentPageContext): string {
  const text = message.slice(0, 800)
  if (!context) {
    return text
  }
  const parts = [`当前页面类型：${context.type.slice(0, 32)}`]
  if (context.slug) {
    parts.push(`slug：${context.slug.slice(0, 120)}`)
  }
  if (context.title) {
    parts.push(`标题：${context.title.slice(0, 120)}`)
  }
  return `${parts.join('；')}\n任务：${text}`
}

function parseToolCalls(body: unknown): PlannedToolCall[] {
  if (typeof body !== 'object' || body === null) {
    return []
  }
  const choices = (body as Record<string, unknown>).choices
  if (!Array.isArray(choices)) {
    return []
  }
  const first = choices[0]
  if (typeof first !== 'object' || first === null) {
    return []
  }
  const message = (first as Record<string, unknown>).message
  if (typeof message !== 'object' || message === null) {
    return []
  }
  const rawCalls = (message as Record<string, unknown>).tool_calls
  if (!Array.isArray(rawCalls)) {
    return []
  }
  const allowed = new Set(SITE_AGENT_TOOLS.map((tool) => tool.name))
  const calls: PlannedToolCall[] = []
  for (const item of rawCalls) {
    if (typeof item !== 'object' || item === null) {
      continue
    }
    const fn = (item as Record<string, unknown>).function
    if (typeof fn !== 'object' || fn === null) {
      continue
    }
    const name = (fn as Record<string, unknown>).name
    const rawArgs = (fn as Record<string, unknown>).arguments
    if (typeof name !== 'string' || !allowed.has(name)) {
      continue
    }
    let args: Record<string, unknown> = {}
    if (typeof rawArgs === 'string' && rawArgs.trim()) {
      try {
        const parsed: unknown = JSON.parse(rawArgs)
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          args = parsed as Record<string, unknown>
        }
      } catch {
        args = {}
      }
    }
    calls.push({ tool: name, args })
  }
  return calls
}

export async function planWithModel(
  input: { message: string; context?: SiteAgentPageContext; model: SiteAgentModelConnection },
  deps: ModelPlannerDeps = {},
): Promise<PlanResult> {
  if (!input.model.configured) {
    return { ...planDeterministic(input.message, input.context), degradedReason: '共享模型未配置' }
  }
  const fallback = planDeterministic(input.message, input.context)
  let response: Response
  try {
    const url = resolveChatCompletionsUrl(input.model.baseUrl)
    response = await (deps.fetchImpl ?? globalThis.fetch)(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.model.apiKey}`,
      },
      body: JSON.stringify({
        model: input.model.model,
        temperature: 0.2,
        tool_choice: 'auto',
        tools: SITE_AGENT_TOOL_SCHEMAS,
        messages: [
          { role: 'system', content: SITE_AGENT_SYSTEM_PROMPT },
          { role: 'user', content: buildUserContent(input.message, input.context) },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
      redirect: 'error',
    })
  } catch {
    return { ...fallback, degradedReason: '模型服务不可用，已切换站内确定性模式' }
  }
  if (!response.ok) {
    return { ...fallback, degradedReason: '模型服务返回错误，已切换站内确定性模式' }
  }
  try {
    const body: unknown = await response.json()
    const calls = parseToolCalls(body)
    if (calls.length === 0) {
      return { ...fallback, degradedReason: '模型未给出工具调用，已由规则引擎补充检索' }
    }
    return { calls: calls.slice(0, MAX_TOOL_CALLS), modelUsed: true, degradedReason: null }
  } catch {
    return { ...fallback, degradedReason: '模型响应解析失败，已切换站内确定性模式' }
  }
}
```

- [x] **T2-S4：运行测试确认通过**

Run: `npm test -- tests/lib/site-agent/planner.test.ts && npm run lint && npm run typecheck`
Expected: PASS（4 tests）；lint 与 typecheck 无报错。

- [x] **T2-S5：本地提交（不勾选 checkbox）**

```bash
git add lib/site-agent/prompts.ts lib/site-agent/planner.ts tests/lib/site-agent/planner.test.ts
git commit -m "feat(site-agent): add system prompt and deterministic/model planner"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 3：T3 · 1.2/1.3 匿名 IP 限流与运行时降级主入口

- [x] T3 · 1.2/1.3 匿名 IP 限流与运行时降级主入口

**Files:**
- Create: `lib/site-agent/rate-limit.ts`
- Create: `lib/site-agent/runtime.ts`
- Test: `tests/lib/site-agent/rate-limit.test.ts`
- Test: `tests/lib/site-agent/runtime.test.ts`
- Scope: 仅 `lib/site-agent/` 限流与运行时模块。

**Interfaces:**
- Consumes: `planDeterministic` / `planWithModel`（Task 2）、`executeTool` / `SITE_AGENT_TOOLS`（Task 1）、`SiteAgentInput` / `SiteAgentResponse` / `SiteAgentTool`（Task 1）。
- Produces: `RATE_LIMIT_MAX`、`RATE_LIMIT_WINDOW_MS`、`RATE_LIMIT_MAX_KEYS`、`clientIpFromHeaders(headers)`、`checkRateLimit(key, now?)`、`resetRateLimit()`、`SiteAgentDeps`、`MAX_PLANNING_ROUNDS`、`runSiteAgent(input, deps)`。

- [x] **T3-S1：写失败测试**

`tests/lib/site-agent/rate-limit.test.ts`：
```ts
import { beforeEach, describe, expect, it } from 'vitest'
import {
  checkRateLimit,
  clientIpFromHeaders,
  RATE_LIMIT_MAX,
  RATE_LIMIT_MAX_KEYS,
  resetRateLimit,
} from '@/lib/site-agent/rate-limit'

describe('匿名 IP 固定窗口限流', () => {
  beforeEach(() => resetRateLimit())

  it('优先 x-real-ip，其次 XFF 末段，缺省 anonymous', () => {
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' })))
      .toBe('1.2.3.4')
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '5.6.7.8, 9.10.11.12' })))
      .toBe('9.10.11.12')
    expect(clientIpFromHeaders(new Headers())).toBe('anonymous')
  })

  it('同一 IP 60 秒内第 11 次请求被限流，窗口重置后恢复', () => {
    let now = 1_700_000_000_000
    for (let i = 1; i <= RATE_LIMIT_MAX; i++) {
      expect(checkRateLimit('ip-1', now).allowed).toBe(true)
      now += 1_000
    }
    const blocked = checkRateLimit('ip-1', now)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)
    expect(checkRateLimit('ip-2', now).allowed).toBe(true)
    expect(checkRateLimit('ip-1', now + 60_000).allowed).toBe(true)
  })

  it('键数量达到上限时清理过期键并仍能容纳新 IP', () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RATE_LIMIT_MAX_KEYS; i++) {
      checkRateLimit(`old-${i}`, now - 120_000)
    }
    expect(checkRateLimit('new-ip', now).allowed).toBe(true)
  })
})
```

`tests/lib/site-agent/runtime.test.ts`：
```ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import { runSiteAgent } from '@/lib/site-agent/runtime'
import type { SiteAgentModelConnection, SiteAgentTool, ToolContext } from '@/lib/site-agent/types'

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
})
```

- [x] **T3-S2：运行测试确认失败**

Run: `npm test -- tests/lib/site-agent/rate-limit.test.ts tests/lib/site-agent/runtime.test.ts`
Expected: FAIL（Cannot find modules）。

- [x] **T3-S3：写最小实现**

`lib/site-agent/rate-limit.ts`：
```ts
export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

export const RATE_LIMIT_MAX = 10
export const RATE_LIMIT_WINDOW_MS = 60_000
export const RATE_LIMIT_MAX_KEYS = 5000

const buckets = new Map<string, { count: number; resetAt: number }>()

export function clientIpFromHeaders(headers: Headers): string {
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) {
    return realIp.slice(0, 64)
  }
  const xff = headers.get('x-forwarded-for')
  if (xff) {
    const tail = xff.split(',').map((part) => part.trim()).filter(Boolean).pop()
    if (tail) {
      return tail.slice(0, 64)
    }
  }
  return 'anonymous'
}

export function checkRateLimit(key: string, now: number = Date.now()): RateLimitResult {
  if (buckets.size >= RATE_LIMIT_MAX_KEYS) {
    for (const [candidate, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(candidate)
      }
    }
    if (buckets.size >= RATE_LIMIT_MAX_KEYS) {
      const oldest = buckets.keys().next().value
      if (oldest !== undefined) {
        buckets.delete(oldest)
      }
    }
  }
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1, retryAfterSeconds: 60 }
  }
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  if (existing.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0, retryAfterSeconds }
  }
  existing.count += 1
  return { allowed: true, remaining: RATE_LIMIT_MAX - existing.count, retryAfterSeconds }
}

export function resetRateLimit(): void {
  buckets.clear()
}
```

`lib/site-agent/runtime.ts`：
```ts
import type { AppDb } from '@/lib/db/client'
import { planDeterministic, planWithModel } from './planner'
import { executeTool, SITE_AGENT_TOOLS } from './tools'
import type {
  AgentEvidence, AgentStep, SiteAgentInput, SiteAgentResponse, SiteAgentTool, ToolContext,
} from './types'

export const MAX_PLANNING_ROUNDS = 3
export const MAX_TOOL_CALLS = 3
export const MAX_EVIDENCE_CARDS = 8

const TOOL_LABEL: Record<string, string> = {
  search_knowledge: '检索评测知识库',
  list_assistants: '读取助手档案',
  compare_assistants: '整理横向对比',
  show_scores: '核对官方评分',
  list_reviews: '检索评测文章',
  list_topics: '读取社区话题',
  explain_methodology: '解释评测方法论',
  run_harness: '执行自建 Harness',
}

export interface SiteAgentDeps {
  db: AppDb
  planWithModelImpl?: typeof planWithModel
  tools?: readonly SiteAgentTool[]
  now?: () => number
}

function redact(text: string, secrets: string[]): string {
  let result = text
  for (const secret of secrets) {
    if (secret) {
      result = result.split(secret).join('***')
    }
  }
  return result.replace(/Bearer\s+\S+/gi, '凭据已隐藏')
}

function buildFollowUps(evidence: AgentEvidence[]): string[] {
  const hasPreview = evidence.some((item) => item.preview)
  const hasScores = evidence.some((item) => item.source === 'official-score')
  if (hasPreview) {
    return ['哪些是已发布的真实评分？', '九维度评分口径是什么？', '查看社区对此的讨论']
  }
  if (hasScores) {
    return ['对比这些助手的九维度表现', '解释这些维度的评分口径', '看看社区里对此的讨论']
  }
  return ['有哪些已发布评测文章？', '查看九维度评测方法论', '对比已发布助手档案']
}

export async function runSiteAgent(
  input: SiteAgentInput,
  deps: SiteAgentDeps,
): Promise<SiteAgentResponse> {
  const now = deps.now ?? input.now ?? Date.now
  const registry = deps.tools ?? SITE_AGENT_TOOLS
  const ctx: ToolContext = {
    db: deps.db,
    user: input.user,
    model: input.model,
    now,
  }
  const secrets = [input.model.apiKey]
  const plan = input.model.configured
    ? await (deps.planWithModelImpl ?? planWithModel)({
        message: input.message,
        context: input.context,
        model: input.model,
      })
    : planDeterministic(input.message, input.context)

  const steps: AgentStep[] = []
  const evidence: AgentEvidence[] = []
  const seen = new Set<string>()
  for (let round = 0; round < MAX_PLANNING_ROUNDS && steps.length < MAX_TOOL_CALLS; round++) {
    const call = plan.calls.find((candidate) => !seen.has(candidate.tool))
    if (!call) {
      break
    }
    seen.add(call.tool)
    const label = TOOL_LABEL[call.tool] ?? call.tool
    try {
      const result = await executeTool(call.tool, call.args, ctx, registry)
      steps.push({
        tool: call.tool,
        label,
        status: 'done',
        detail: redact(result.summary, secrets),
      })
      for (const item of result.evidence) {
        if (evidence.length >= MAX_EVIDENCE_CARDS) {
          break
        }
        evidence.push({
          ...item,
          title: redact(item.title, secrets),
          summary: redact(item.summary, secrets),
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      steps.push({
        tool: call.tool,
        label,
        status: 'skipped',
        detail: redact(`工具调用未成功：${message}`, secrets),
      })
    }
    if (evidence.length >= 3) {
      break
    }
  }

  const degraded = !input.model.configured || !plan.modelUsed
  const modeNote = degraded ? '当前以站内确定性模式运行。' : ''
  const details = steps.filter((step) => step.status === 'done').map((step) => step.detail).join(' ')
  const reply = evidence.length > 0
    ? redact(`${modeNote}${details} 以下证据卡可点击查看来源，回答不超出已发布内容。`, secrets)
    : redact(`${modeNote}当前没有可用于回答该问题的已发布证据，暂不提供数值结论；请换个关键词或查看评测知识库、方法论与对比矩阵。`, secrets)

  return {
    reply,
    steps,
    evidence,
    followUps: buildFollowUps(evidence),
    degraded,
    modelConfigured: input.model.configured,
  }
}
```

- [x] **T3-S4：运行测试确认通过**

Run: `npm test -- tests/lib/site-agent/rate-limit.test.ts tests/lib/site-agent/runtime.test.ts && npm run lint && npm run typecheck`
Expected: PASS（3 + 3 tests）；lint 与 typecheck 无报错。

- [x] **T3-S5：本地提交（不勾选 checkbox）**

```bash
git add lib/site-agent/rate-limit.ts lib/site-agent/runtime.ts tests/lib/site-agent/rate-limit.test.ts tests/lib/site-agent/runtime.test.ts
git commit -m "feat(site-agent): add IP rate limit and deterministic fallback runtime"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 4：T4 · 2.1 /api/site-agent 对话接口与 askSiteAgentAction

- [x] T4 · 2.1 /api/site-agent 对话接口与 askSiteAgentAction

**Files:**
- Create: `app/api/site-agent/service.ts`
- Create: `app/api/site-agent/route.ts`
- Create: `app/api/site-agent/actions.ts`
- Test: `tests/app/site-agent-api.test.ts`
- Scope: 仅 `app/api/site-agent/` 模块；不新增运行时依赖。

**Interfaces:**
- Consumes: `handleSiteAgentTurn` 所依赖的 `runSiteAgent`（Task 3）、`checkRateLimit` / `clientIpFromHeaders`（Task 3）、`decryptApiKey` / `maskApiKey`（`lib/agent/crypto.ts`）、`getCurrentUser`（`lib/community-auth.ts`）。
- Produces: `SiteAgentTurnResult`、`handleSiteAgentTurn(raw, headers, deps?)`、`POST(request)`、`askSiteAgentAction({ message, context? })`；响应体恒定包含 `reply`、`steps`、`evidence`、`followUps`、`degraded`、`modelConfigured`、`modelApiKeyMask`。

- [x] **T4-S1：写失败测试**

`tests/app/site-agent-api.test.ts`：
```ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnection } from '@/lib/agent/queries'
import { COMMUNITY_SESSION_COOKIE, type CommunityUserView } from '@/lib/community-auth'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import { resetRateLimit } from '@/lib/site-agent/rate-limit'

const state = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  user: null as CommunityUserView | null,
  headers: new Map<string, string>(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('@/lib/community-auth', () => ({
  COMMUNITY_SESSION_COOKIE: 'totalk_community',
  getCurrentUser: async () => state.user,
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }) }))
vi.mock('next/headers', () => ({
  headers: async () => {
    const result = new Headers()
    for (const [key, value] of state.headers) {
      result.set(key, value)
    }
    return result
  },
}))

import { POST } from '@/app/api/site-agent/route'
import { askSiteAgentAction } from '@/app/api/site-agent/actions'

const API_KEY = 'ark-sk-shared-site-agent-9876'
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
  db.insert(schema.contentItems).values({
    id: 'w1', type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
    status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
    summary: '训练数据泄漏导致分数虚高', tags: null,
  }).run()
  db.insert(schema.wikiEntries).values({
    contentId: 'w1', dimension: null, method: null, scenario: null,
    term: '基准污染', body: '正文',
  }).run()
  createConnection(db, {
    userId: USER.id,
    ownerUserId: null,
    name: '全站共享火山订阅',
    providerType: 'volcengine',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    modelId: 'doubao-pro-32k',
    apiKey: API_KEY,
  })
  return db
}

function request(body: unknown, ip = '203.0.113.10'): Request {
  return new Request('http://localhost/api/site-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-real-ip': ip },
    body: JSON.stringify(body),
  })
}

describe('/api/site-agent 与 askSiteAgentAction', () => {
  beforeEach(() => {
    resetRateLimit()
    state.db = freshDb()
    state.user = null
    state.headers = new Map([['x-real-ip', '203.0.113.20']])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('匿名访客可对话并返回证据卡，响应仅含掩码不含密钥或密文', async () => {
    const fetchSpy = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchSpy)
    const response = await POST(request({ message: '有哪些关于基准污染的知识条目' }))
    expect(response.status).toBe(200)
    const body = await response.json() as {
      reply: string
      evidence: Array<{ href: string }>
      followUps: string[]
      modelConfigured: boolean
      modelApiKeyMask: string
    }
    expect(body.modelConfigured).toBe(true)
    expect(body.modelApiKeyMask).toBe('****9876')
    expect(body.evidence[0]?.href).toBe('/wiki/benchmark-contamination')
    expect(body.followUps.length).toBeGreaterThan(0)
    expect(JSON.stringify(body)).not.toContain(API_KEY)
    expect(JSON.stringify(body)).not.toContain('v1:')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('同 IP 第 11 次请求返回 429 与 Retry-After', async () => {
    for (let i = 1; i <= 10; i++) {
      const ok = await POST(request({ message: '方法论' }, '198.51.100.7'))
      expect(ok.status).toBe(200)
    }
    const blocked = await POST(request({ message: '方法论' }, '198.51.100.7'))
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
    const body = await blocked.json() as { rateLimited: boolean; evidence: unknown[] }
    expect(body.rateLimited).toBe(true)
    expect(body.evidence).toEqual([])
  })

  it('非法请求返回 400，askSiteAgentAction 复用同一入口', async () => {
    const bad = await POST(request({ message: '   ' }, '198.51.100.8'))
    expect(bad.status).toBe(400)

    state.user = USER
    const direct = await askSiteAgentAction({
      message: '有哪些关于基准污染的知识条目',
      context: { type: 'wiki', slug: 'benchmark-contamination', title: '基准污染' },
    })
    expect(direct.evidence[0]?.href).toBe('/wiki/benchmark-contamination')
    expect(direct.modelApiKeyMask).toBe('****9876')
    expect(JSON.stringify(direct)).not.toContain(API_KEY)
    expect(state.headers.get(COMMUNITY_SESSION_COOKIE)).toBeNull()
  })
})
```

- [x] **T4-S2：运行测试确认失败**

Run: `npm test -- tests/app/site-agent-api.test.ts`
Expected: FAIL（Cannot find modules `app/api/site-agent/*`）。

- [x] **T4-S3：写最小实现**

`app/api/site-agent/service.ts`：
```ts
import { isNull } from 'drizzle-orm'
import { decryptApiKey, maskApiKey } from '@/lib/agent/crypto'
import { getCurrentUser, type CommunityUserView } from '@/lib/community-auth'
import { getDb, type AppDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import { checkRateLimit, clientIpFromHeaders } from '@/lib/site-agent/rate-limit'
import { runSiteAgent } from '@/lib/site-agent/runtime'
import type {
  SiteAgentModelConnection, SiteAgentPageContext, SiteAgentResponse,
} from '@/lib/site-agent/types'

export interface SiteAgentTurnDeps {
  db?: AppDb
  user?: CommunityUserView | null
  now?: number
}

export type SiteAgentTurnResult =
  | { ok: true; status: 200; body: SiteAgentResponse & { modelApiKeyMask: string | null } }
  | { ok: true; status: 429; body: SiteAgentResponse & { modelApiKeyMask: null; rateLimited: true }; retryAfterSeconds: number }
  | { ok: false; status: 400; body: { error: string } }

function readSharedModel(db: AppDb): SiteAgentModelConnection {
  try {
    const row = db.select().from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .orderBy(agentModelConnections.createdAt)
      .get()
    if (!row || row.status === 'error') {
      return { configured: false, baseUrl: '', apiKey: '', model: '' }
    }
    return {
      configured: true,
      baseUrl: row.baseUrl,
      apiKey: decryptApiKey(row.apiKeyCipher),
      model: row.modelId,
    }
  } catch {
    return { configured: false, baseUrl: '', apiKey: '', model: '' }
  }
}

function parseContext(raw: unknown): SiteAgentPageContext | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined
  }
  const candidate = raw as Record<string, unknown>
  const type = typeof candidate.type === 'string' ? candidate.type.trim().slice(0, 32) : ''
  if (!type) {
    return undefined
  }
  return {
    type,
    slug: typeof candidate.slug === 'string' ? candidate.slug.trim().slice(0, 120) : undefined,
    title: typeof candidate.title === 'string' ? candidate.title.trim().slice(0, 120) : undefined,
  }
}

export async function handleSiteAgentTurn(
  raw: unknown,
  headers: Headers,
  deps: SiteAgentTurnDeps = {},
): Promise<SiteAgentTurnResult> {
  const now = deps.now ?? Date.now
  const rate = checkRateLimit(clientIpFromHeaders(headers), now)
  if (!rate.allowed) {
    return {
      ok: true,
      status: 429,
      retryAfterSeconds: rate.retryAfterSeconds,
      body: {
        reply: '请求过于频繁，请稍后再试。',
        steps: [],
        evidence: [],
        followUps: [],
        degraded: true,
        modelConfigured: false,
        modelApiKeyMask: null,
        rateLimited: true,
      },
    }
  }
  const payload = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {}
  const message = typeof payload.message === 'string' ? payload.message.trim().slice(0, 800) : ''
  if (!message) {
    return { ok: false, status: 400, body: { error: '请输入任务描述' } }
  }
  const db = deps.db ?? getDb()
  const user = deps.user !== undefined ? deps.user : await getCurrentUser()
  const model = readSharedModel(db)
  const response = await runSiteAgent(
    { message, context: parseContext(payload.context), user, model },
    { db, now: () => now },
  )
  return {
    ok: true,
    status: 200,
    body: { ...response, modelApiKeyMask: model.configured ? maskApiKey(model.apiKey) : null },
  }
}
```

`app/api/site-agent/route.ts`：
```ts
import { NextResponse } from 'next/server'
import { handleSiteAgentTurn } from './service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<NextResponse> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return NextResponse.json({ error: '请求格式不正确' }, { status: 400 })
  }
  const result = await handleSiteAgentTurn(raw, request.headers)
  if (!result.ok) {
    return NextResponse.json(result.body, { status: result.status })
  }
  if (result.status === 429) {
    return NextResponse.json(result.body, {
      status: 429,
      headers: { 'Retry-After': String(result.retryAfterSeconds) },
    })
  }
  return NextResponse.json(result.body, { status: 200 })
}
```

`app/api/site-agent/actions.ts`：
```ts
'use server'

import { headers } from 'next/headers'
import type { SiteAgentPageContext, SiteAgentResponse } from '@/lib/site-agent/types'
import { handleSiteAgentTurn } from './service'

export type AskSiteAgentResult = SiteAgentResponse & {
  modelApiKeyMask: string | null
  rateLimited?: true
  error?: string
}

export async function askSiteAgentAction(input: {
  message: string
  context?: SiteAgentPageContext
}): Promise<AskSiteAgentResult> {
  const incoming = await headers()
  const forwarded = new Headers()
  incoming.forEach((value, key) => forwarded.set(key, value))
  const result = await handleSiteAgentTurn(input, forwarded)
  if (!result.ok) {
    return {
      reply: result.body.error,
      steps: [],
      evidence: [],
      followUps: [],
      degraded: true,
      modelConfigured: false,
      modelApiKeyMask: null,
      error: result.body.error,
    }
  }
  return result.body
}
```

- [x] **T4-S4：运行测试确认通过**

Run: `npm test -- tests/app/site-agent-api.test.ts && npm run lint && npm run typecheck && npm run build`
Expected: PASS（3 tests）；lint / typecheck / build 均无报错。

- [x] **T4-S5：本地提交（不勾选 checkbox）**

```bash
git add app/api/site-agent/service.ts app/api/site-agent/route.ts app/api/site-agent/actions.ts tests/app/site-agent-api.test.ts
git commit -m "feat(site-agent): add rate-limited chat API and server action"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 5：T5 · 2.2 /admin/agent 管理员共享模型配置

- [x] T5 · 2.2 /admin/agent 管理员共享模型配置

**Files:**
- Create: `app/admin/(protected)/agent/form-state.ts`
- Create: `app/admin/(protected)/agent/actions.ts`
- Create: `app/admin/(protected)/agent/shared-model-form.tsx`
- Create: `app/admin/(protected)/agent/page.tsx`
- Test: `tests/app/admin-agent-page.test.tsx`
- Scope: 仅 `app/admin/(protected)/agent/` 模块；复用现有 `app/admin/(protected)/layout.tsx` 的管理员守卫，不改鉴权实现。

**Interfaces:**
- Consumes: `verifyAdminAction` / `SESSION_COOKIE`（`lib/admin-session.ts`）、`parseConnectionInput`（`lib/agent/validation.ts`）、`createConnection` / `deleteSharedConnection` / `updateSharedConnectionCheck` / `listConnectionsForUser` / `listRunsForUser` / `getRunWithItemsForUser`（`lib/agent/queries.ts`）、`AgentConsole`（`components/agent/agent-console.tsx`）、`applyProviderPreset`（`components/agent/presets.ts`）。
- Produces: `SharedAgentFormState`、`INITIAL_SHARED_AGENT_FORM_STATE`、`saveSharedModelAction`、`testSharedModelAction`、`deleteSharedModelAction`、`SharedModelForm`、`AdminAgentPage`（路由 `/admin/agent`）。

- [x] **T5-S1：写失败测试**

`tests/app/admin-agent-page.test.tsx`：
```ts
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnection } from '@/lib/agent/queries'
import { SESSION_COOKIE, signSession } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, type CommunityUserView } from '@/lib/community-auth'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  user: null as CommunityUserView | null,
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name)
      ? { name, value: state.cookies.get(name)! }
      : undefined,
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('@/lib/community-auth', () => ({
  getCurrentUser: async () => state.user,
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }) }))
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const, message: '' }, () => {}, false] as const,
  }
})
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import AdminAgentPage from '@/app/admin/(protected)/agent/page'
import {
  saveSharedModelAction,
  testSharedModelAction,
  deleteSharedModelAction,
} from '@/app/admin/(protected)/agent/actions'
import { INITIAL_SHARED_AGENT_FORM_STATE } from '@/app/admin/(protected)/agent/form-state'

const API_KEY = 'ark-sk-admin-shared-secret-6789'
const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1,
}
const SECRET = 'test-session-secret-at-least-16'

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
  createConnection(db, {
    userId: USER.id,
    ownerUserId: null,
    name: '全站共享火山订阅',
    providerType: 'volcengine',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    modelId: 'doubao-pro-32k',
    apiKey: API_KEY,
  })
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    fd.set(key, value)
  }
  return fd
}

describe('/admin/agent 共享模型配置', () => {
  beforeEach(() => {
    state.db = freshDb()
    state.user = USER
    state.cookies = new Map([[SESSION_COOKIE, signSession(SECRET)]])
    state.revalidatePath.mockClear()
  })
  afterEach(() => vi.restoreAllMocks())

  it('渲染火山引擎预设、共享连接掩码与既有 Harness 控制台，绝不输出密钥或密文', async () => {
    const html = renderToStaticMarkup(await AdminAgentPage())
    expect(html).toContain('全站共享模型')
    expect(html).toContain('火山引擎方舟')
    expect(html).toContain('****6789')
    expect(html).toContain('doubao-pro-32k')
    expect(html).not.toContain(API_KEY)
    expect(html).not.toContain('v1:')
  })

  it('非管理员会话不能保存、测试或删除共享连接', async () => {
    state.cookies.delete(SESSION_COOKIE)
    const saved = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '新共享', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: API_KEY,
      }),
    )
    expect(saved.status).toBe('error')
    expect(saved.message).toContain('管理员')
    expect((await testSharedModelAction()).ok).toBe(false)
    expect((await deleteSharedModelAction()).ok).toBe(false)
    expect(state.db.select().from(schema.agentModelConnections).all()).toHaveLength(1)
  })

  it('管理员保存替换唯一共享连接且响应只含掩码；非管理员不产生共享行', async () => {
    state.user = null
    state.cookies.delete(SESSION_COOKIE)
    const rejected = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '匿名尝试', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: API_KEY,
      }),
    )
    expect(rejected.status).toBe('error')
    expect(state.db.select().from(schema.agentModelConnections).all()).toHaveLength(1)

    state.user = USER
    state.cookies.set(SESSION_COOKIE, signSession(SECRET))
    const saved = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '更新后的共享模型', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: 'ark-sk-new-shared-key-4321',
      }),
    )
    expect(saved.status).toBe('success')
    expect(JSON.stringify(saved)).not.toContain('ark-sk-new-shared-key-4321')
    expect(JSON.stringify(saved)).not.toContain('v1:')
    const rows = state.db.select().from(schema.agentModelConnections).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]?.ownerUserId).toBeNull()
    expect(rows[0]?.apiKeyMask).toBe('****4321')
  })
})
```

- [x] **T5-S2：运行测试确认失败**

Run: `npm test -- tests/app/admin-agent-page.test.tsx`
Expected: FAIL（Cannot find module ` '@/app/admin/(protected)/agent/page'`）。

- [x] **T5-S3：写最小实现**

`app/admin/(protected)/agent/form-state.ts`：
```ts
export interface SharedAgentFormState {
  status: 'idle' | 'success' | 'error'
  message: string
  fieldErrors?: Record<string, string>
}

export const INITIAL_SHARED_AGENT_FORM_STATE: SharedAgentFormState = {
  status: 'idle',
  message: '',
}
```

`app/admin/(protected)/agent/actions.ts`：
```ts
'use server'

import { isNull } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { chatCompletion } from '@/lib/agent/client'
import { decryptApiKey } from '@/lib/agent/crypto'
import {
  createConnection,
  deleteSharedConnection,
  updateSharedConnectionCheck,
} from '@/lib/agent/queries'
import { parseConnectionInput, type AgentFieldErrors } from '@/lib/agent/validation'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import { getEnv } from '@/lib/env'
import type { SharedAgentFormState } from './form-state'

const ADMIN_REQUIRED = '仅管理员可配置全站共享模型'
const REVALIDATE_PATHS = ['/admin/agent', '/']

function toFieldErrors(errors: AgentFieldErrors): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(errors)) {
    if (value) {
      result[key] = value
    }
  }
  return result
}

function safeErrorMessage(error: unknown, secrets: string[]): string {
  let message = error instanceof Error ? error.message : String(error)
  for (const secret of secrets) {
    if (secret) {
      message = message.split(secret).join('***')
    }
  }
  return message.replace(/Bearer\s+\S+/gi, '凭据已隐藏').trim() || '操作失败，请稍后重试'
}

async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return verifyAdminAction(token, getEnv().SESSION_SECRET)
}

function revalidateShared() {
  for (const path of REVALIDATE_PATHS) {
    revalidatePath(path)
  }
}

export async function saveSharedModelAction(
  _prev: SharedAgentFormState,
  formData: FormData,
): Promise<SharedAgentFormState> {
  if (!(await isAdmin())) {
    return { status: 'error', message: ADMIN_REQUIRED }
  }
  const parsed = parseConnectionInput({
    name: String(formData.get('name') ?? '全站共享模型'),
    providerType: String(formData.get('providerType') ?? ''),
    baseUrl: String(formData.get('baseUrl') ?? ''),
    modelId: String(formData.get('modelId') ?? ''),
    apiKey: String(formData.get('apiKey') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: '请检查共享模型配置',
      fieldErrors: toFieldErrors(parsed.fieldErrors),
    }
  }
  const user = await getCurrentUser()
  if (!user) {
    return { status: 'error', message: '请先登录管理员账号' }
  }
  const db = getDb()
  try {
    const existing = db.select({ id: agentModelConnections.id })
      .from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .all()
    for (const row of existing) {
      deleteSharedConnection(db, row.id)
    }
    const connection = createConnection(db, {
      ...parsed.data,
      userId: user.id,
      ownerUserId: null,
    })
    revalidateShared()
    return {
      status: 'success',
      message: `全站共享模型已保存：${connection.name}（${connection.apiKeyMask}）`,
    }
  } catch (error) {
    return { status: 'error', message: safeErrorMessage(error, [parsed.data.apiKey]) }
  }
}

export async function testSharedModelAction(): Promise<{ ok: boolean; message: string }> {
  if (!(await isAdmin())) {
    return { ok: false, message: ADMIN_REQUIRED }
  }
  const db = getDb()
  const row = db.select().from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  if (!row) {
    return { ok: false, message: '尚未配置全站共享模型' }
  }
  let apiKey: string
  try {
    apiKey = decryptApiKey(row.apiKeyCipher)
  } catch (error) {
    const message = safeErrorMessage(error, [row.apiKeyCipher])
    updateSharedConnectionCheck(db, row.id, 'error', message)
    revalidateShared()
    return { ok: false, message }
  }
  try {
    const result = await chatCompletion({
      baseUrl: row.baseUrl,
      apiKey,
      model: row.modelId,
      prompt: '请回复 OK',
      timeoutMs: 15_000,
    })
    updateSharedConnectionCheck(db, row.id, 'active', null)
    revalidateShared()
    return { ok: true, message: `连接正常，耗时 ${result.durationMs} ms` }
  } catch (error) {
    const message = safeErrorMessage(error, [apiKey, row.apiKeyCipher])
    updateSharedConnectionCheck(db, row.id, 'error', message)
    revalidateShared()
    return { ok: false, message }
  }
}

export async function deleteSharedModelAction(): Promise<{ ok: boolean; message: string }> {
  if (!(await isAdmin())) {
    return { ok: false, message: ADMIN_REQUIRED }
  }
  const db = getDb()
  const row = db.select({ id: agentModelConnections.id })
    .from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  if (!row || !deleteSharedConnection(db, row.id)) {
    return { ok: false, message: '尚未配置全站共享模型' }
  }
  revalidateShared()
  return { ok: true, message: '已移除共享模型，全站 Agent 将以站内确定性模式运行' }
}
```

`app/admin/(protected)/agent/shared-model-form.tsx`：
```tsx
'use client'

import { useActionState, useState } from 'react'
import { applyProviderPreset } from '@/components/agent/presets'
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'
import {
  deleteSharedModelAction,
  saveSharedModelAction,
  testSharedModelAction,
} from './actions'
import { INITIAL_SHARED_AGENT_FORM_STATE } from './form-state'

export interface SharedModelView {
  name: string
  providerType: 'volcengine' | 'openai-compatible'
  baseUrl: string
  modelId: string
  apiKeyMask: string
  status: 'active' | 'error'
  lastError: string | null
}

export function SharedModelForm({ shared }: { shared: SharedModelView | null }) {
  const [state, formAction, pending] = useActionState(
    saveSharedModelAction,
    INITIAL_SHARED_AGENT_FORM_STATE,
  )
  const [providerType, setProviderType] = useState<'volcengine' | 'openai-compatible'>(
    shared?.providerType ?? 'volcengine',
  )
  const [baseUrl, setBaseUrl] = useState(shared?.baseUrl ?? VOLCENGINE_ARK_BASE_URL)

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <h2 className="text-section font-semibold text-ink-primary">全站共享模型</h2>
      <p className="mt-2 text-body-sm text-ink-secondary">
        填入站长火山引擎订阅或自定义 OpenAI 兼容端点，保存后全站 Agent 共享使用；密钥加密保存，仅显示掩码。
      </p>
      {shared ? (
        <p className="mt-3 text-body-sm text-ink-secondary">
          {`当前配置：${shared.name} · ${shared.apiKeyMask} · ${shared.status === 'active' ? '正常' : '异常'}`}
        </p>
      ) : null}
      <form action={formAction} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-body-sm text-ink-primary">
          名称
          <input name="name" defaultValue={shared?.name ?? '全站共享模型'} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary">
          提供方
          <select
            name="providerType"
            value={providerType}
            onChange={(event) => {
              const next = event.target.value as 'volcengine' | 'openai-compatible'
              setProviderType(next)
              setBaseUrl(applyProviderPreset(next, baseUrl))
            }}
            className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2"
          >
            <option value="volcengine">火山引擎方舟</option>
            <option value="openai-compatible">OpenAI 兼容</option>
          </select>
        </label>
        <label className="text-body-sm text-ink-primary">
          服务地址
          <input name="baseUrl" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary">
          模型名 / Endpoint ID
          <input name="modelId" defaultValue={shared?.modelId ?? 'doubao-pro-32k'} className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        <label className="text-body-sm text-ink-primary sm:col-span-2">
          API Key
          <input name="apiKey" type="password" autoComplete="off" required placeholder="填入新的 API Key（保存后替换现有密钥）" className="mt-1 w-full rounded-card border border-surface-border bg-surface-canvas px-3 py-2" />
        </label>
        {state.fieldErrors ? (
          <p className="text-body-sm text-brand-coral sm:col-span-2">{Object.values(state.fieldErrors).join('；')}</p>
        ) : null}
        {state.message ? (
          <p className="text-body-sm text-ink-secondary sm:col-span-2">{state.message}</p>
        ) : null}
        <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-4 text-sm font-medium text-ink-inverse focus-ring">
          保存共享模型
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => { void testSharedModelAction() }} className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-canvas px-3 text-sm font-medium text-ink-primary focus-ring">
          测试连接
        </button>
        <button type="button" onClick={() => { void deleteSharedModelAction() }} className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-canvas px-3 text-sm font-medium text-ink-secondary focus-ring">
          移除共享模型
        </button>
      </div>
    </section>
  )
}
```

`app/admin/(protected)/agent/page.tsx`：
```tsx
import type { Metadata } from 'next'
import { isNull } from 'drizzle-orm'
import { AgentConsole } from '@/components/agent/agent-console'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import {
  getRunWithItemsForUser,
  listConnectionsForUser,
  listRunsForUser,
  type AgentRunItemView,
} from '@/lib/agent/queries'
import { SharedModelForm, type SharedModelView } from './shared-model-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '全站 Agent 模型与运行底座',
  description: '配置全站共享模型连接，管理个人连接并回看 Harness 运行历史。',
}

export default async function AdminAgentPage() {
  const user = await getCurrentUser()
  if (!user) {
    return <p className="text-body-sm text-ink-secondary">请先登录管理员账号。</p>
  }
  const db = getDb()
  const sharedRow = db.select({
    name: agentModelConnections.name,
    providerType: agentModelConnections.providerType,
    baseUrl: agentModelConnections.baseUrl,
    modelId: agentModelConnections.modelId,
    apiKeyMask: agentModelConnections.apiKeyMask,
    status: agentModelConnections.status,
    lastError: agentModelConnections.lastError,
  }).from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  const shared: SharedModelView | null = sharedRow ?? null
  const connections = listConnectionsForUser(db, user.id)
  const runs = listRunsForUser(db, user.id, 20)
  const runItemsByRunId: Record<string, AgentRunItemView[]> = {}
  for (const run of runs) {
    const detail = getRunWithItemsForUser(db, user.id, run.id)
    if (detail) {
      runItemsByRunId[run.id] = detail.items
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-display font-semibold text-ink-primary">全站共享模型</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          一次配置即供全站 Agent 调用；下方保留既有连接与 Harness 运行历史。
        </p>
      </header>
      <SharedModelForm shared={shared} />
      <AgentConsole
        connections={connections}
        runs={runs}
        runItemsByRunId={runItemsByRunId}
        isAdmin
      />
    </div>
  )
}
```

- [x] **T5-S4：运行测试确认通过**

Run: `npm test -- tests/app/admin-agent-page.test.tsx && npm run lint && npm run typecheck && npm run build`
Expected: PASS（3 tests）；lint / typecheck / build 均无报错。

- [x] **T5-S5：本地提交（不勾选 checkbox）**

```bash
git add "app/admin/(protected)/agent" tests/app/admin-agent-page.test.tsx
git commit -m "feat(site-agent): add admin shared model configuration page"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 6：T6 · 2.3 /agent 收敛重定向并保留运行历史

- [x] T6 · 2.3 /agent 收敛重定向并保留运行历史

**Files:**
- Modify: `app/agent/page.tsx`（仅此生产文件；`app/agent/actions.ts` 与 `app/agent/form-state.ts` 保持不变）
- Test: `tests/app/agent-page.test.tsx`
- Scope: 仅 `/agent` 路由与其测试。

**Interfaces:**
- Consumes: `SESSION_COOKIE` / `verifySession`（`lib/admin-session.ts`）、`getEnv`（`lib/env.ts`）、`redirect`（`next/navigation`）。
- Produces: `AgentPage`：管理员 → `redirect('/admin/agent')`，其他访客 → `redirect('/')`，不读取连接与运行数据。

- [x] **T6-S1：写失败测试**

替换 `tests/app/agent-page.test.tsx` 为：
```ts
import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  verifySession: vi.fn(() => false),
}))

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-secret' }) }))
vi.mock('@/lib/admin-session', () => ({
  SESSION_COOKIE: 'totalk_admin',
  verifySession: mocks.verifySession,
}))

import AgentPage from '@/app/agent/page'

describe('/agent 收敛重定向', () => {
  it('匿名与普通登录用户重定向首页，不暴露独立模块', async () => {
    mocks.isAdmin = false
    mocks.verifySession.mockReturnValue(false)
    mocks.redirect.mockClear()
    await expect(AgentPage()).rejects.toThrow('NEXT_REDIRECT:/')
    expect(mocks.redirect).toHaveBeenCalledWith('/')
  })

  it('管理员重定向 /admin/agent 以保留连接与 Harness 运行历史', async () => {
    mocks.isAdmin = true
    mocks.verifySession.mockReturnValue(true)
    mocks.redirect.mockClear()
    await expect(AgentPage()).rejects.toThrow('NEXT_REDIRECT:/admin/agent')
    expect(mocks.redirect).toHaveBeenCalledWith('/admin/agent')
  })
})
```

- [x] **T6-S2：运行测试确认失败**

Run: `npm test -- tests/app/agent-page.test.tsx`
Expected: FAIL（期望 `NEXT_REDIRECT:/`，实际渲染旧 `AgentConsole` 或 `NEXT_REDIRECT:/login`）。

- [x] **T6-S3：写最小实现**

`app/agent/page.tsx` 全量替换为：
```tsx
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE, verifySession } from '@/lib/admin-session'
import { getEnv } from '@/lib/env'

export const dynamic = 'force-dynamic'

export default async function AgentPage(): Promise<never> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (verifySession(token, getEnv().SESSION_SECRET)) {
    redirect('/admin/agent')
  }
  redirect('/')
}
```

- [x] **T6-S4：运行测试确认通过**

Run: `npm test -- tests/app/agent-page.test.tsx && npm run lint && npm run typecheck && npm run build`
Expected: PASS（2 tests）；lint / typecheck / build 均无报错；`tests/app/agent-actions.test.ts` 与 `tests/components/agent-console.test.tsx` 全绿（既有 Action 与历史数据未丢失）。

- [x] **T6-S5：本地提交（不勾选 checkbox）**

```bash
git add app/agent/page.tsx tests/app/agent-page.test.tsx
git commit -m "feat(site-agent): converge /agent into home and admin runtime base"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 7：T7 · 3.1 首页 Agent 工作台与证据卡

- [x] T7 · 3.1 首页 Agent 工作台与证据卡

**Files:**
- Create: `components/site-agent/evidence-card.tsx`
- Create: `components/site-agent/workspace.tsx`
- Test: `tests/components/site-agent-workspace.test.tsx`
- Scope: 仅 `components/site-agent/` 展示与对话模块（不含抽屉）。

**Interfaces:**
- Consumes: `SiteAgentResponse`、`SiteAgentPageContext`（`lib/site-agent/types.ts`）、`POST /api/site-agent`（Task 4）。
- Produces: `AgentEvidenceCard({ evidence })`、`SiteAgentWorkspace({ compact?, initialContext?, initialPrompt?, modelConfigured?, modelApiKeyMask?, quickTasks? })`。所有交互只通过 `fetch('/api/site-agent')` 发起，不接收任何密钥参数。

- [x] **T7-S1：写失败测试**

`tests/components/site-agent-workspace.test.tsx`：
```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AgentEvidenceCard } from '@/components/site-agent/evidence-card'
import { SiteAgentWorkspace } from '@/components/site-agent/workspace'
import { makeEvidence } from '@/lib/site-agent/types'

describe('首页 Agent 工作台与证据卡', () => {
  it('首屏可见输入、快捷任务与运行模式，且只调用 /api/site-agent', () => {
    const html = renderToStaticMarkup(
      <SiteAgentWorkspace modelConfigured modelApiKeyMask="****9876" />,
    )
    expect(html).toContain('告诉 Agent 你想完成什么评测任务')
    expect(html).toContain('交给 Agent')
    expect(html).toContain('有哪些关于基准污染的知识条目？')
    expect(html).toContain('共享模型已启用 · ****9876')
    expect(html).not.toContain('ark-sk-')
    expect(html).not.toContain('v1:')
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/workspace.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain("fetch('/api/site-agent'")
    expect(source).not.toContain('apiKey')
  })

  it('证据卡展示链接、来源类型与示例预览标注', () => {
    const preview = makeEvidence({
      title: '示例预览 · 九维度对比',
      summary: '示例助手·甲、示例助手·乙',
      href: '/compare',
      source: 'sample-preview',
    })
    const html = renderToStaticMarkup(<AgentEvidenceCard evidence={preview} />)
    expect(html).toContain('href="/compare"')
    expect(html).toContain('来源：示例预览 · 非真实评测结论')
    expect(html).toContain('min-h-11')
  })

  it('确定性模式展示清晰的状态标签与 44px 交互区域', () => {
    const html = renderToStaticMarkup(<SiteAgentWorkspace compact />)
    expect(html).toContain('让 Agent 解读本页')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-ring')
  })
})
```

- [x] **T7-S2：运行测试确认失败**

Run: `npm test -- tests/components/site-agent-workspace.test.tsx`
Expected: FAIL（Cannot find modules）。

- [x] **T7-S3：写最小实现**

`components/site-agent/evidence-card.tsx`：
```tsx
import Link from 'next/link'
import type { AgentEvidence } from '@/lib/site-agent/types'

export function AgentEvidenceCard({ evidence }: { evidence: AgentEvidence }) {
  const metrics = evidence.metrics ? Object.entries(evidence.metrics) : []
  return (
    <li className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={evidence.href}
          className="inline-flex min-h-11 items-center text-base font-semibold text-brand-indigo hover:underline focus-ring"
        >
          {evidence.title}
        </Link>
        <span className="rounded-pill bg-surface-subtle px-2 py-1 text-xs text-ink-secondary">
          {evidence.sourceLabel}
        </span>
      </div>
      <p className="mt-2 text-body-sm text-ink-secondary">{evidence.summary}</p>
      {metrics.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {metrics.map(([key, value]) => (
            <li key={key} className="rounded-card bg-surface-subtle px-2 py-1 text-xs text-ink-primary">
              {`${key}: ${String(value)}`}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}
```

`components/site-agent/workspace.tsx`：
```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import type { SiteAgentPageContext, SiteAgentResponse } from '@/lib/site-agent/types'
import { AgentEvidenceCard } from './evidence-card'

export interface SiteAgentWorkspaceProps {
  compact?: boolean
  initialContext?: SiteAgentPageContext
  initialPrompt?: string
  modelConfigured?: boolean
  modelApiKeyMask?: string | null
  quickTasks?: readonly string[]
}

const DEFAULT_QUICK_TASKS = [
  '有哪些关于基准污染的知识条目？',
  '对比已发布助手的九维度评分',
  '解释九维度评测方法论',
  '社区里有哪些已发布话题？',
] as const

interface ChatTurn {
  question: string
  response: SiteAgentResponse | null
  error?: string
}

export function SiteAgentWorkspace({
  compact = false,
  initialContext,
  initialPrompt,
  modelConfigured = false,
  modelApiKeyMask = null,
  quickTasks = DEFAULT_QUICK_TASKS,
}: SiteAgentWorkspaceProps) {
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [busy, setBusy] = useState(false)
  const startedRef = useRef(false)

  async function ask(question: string, context?: SiteAgentPageContext) {
    const text = question.trim().slice(0, 800)
    if (!text || busy) {
      return
    }
    setBusy(true)
    setInput('')
    setTurns((prev) => [...prev, { question: text, response: null }])
    try {
      const response = await fetch('/api/site-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, context: context ?? initialContext }),
      })
      const body = await response.json() as Partial<SiteAgentResponse> & { error?: string }
      if (!response.ok || !body.reply) {
        throw new Error(body.error ?? 'Agent 暂时不可用，请稍后再试')
      }
      const parsed: SiteAgentResponse = {
        reply: body.reply,
        steps: body.steps ?? [],
        evidence: body.evidence ?? [],
        followUps: body.followUps ?? [],
        degraded: body.degraded ?? true,
        modelConfigured: body.modelConfigured ?? false,
      }
      setTurns((prev) => {
        const next = [...prev]
        next[next.length - 1] = { question: text, response: parsed }
        return next
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Agent 暂时不可用'
      setTurns((prev) => {
        const next = [...prev]
        next[next.length - 1] = { question: text, response: null, error: message }
        return next
      })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (startedRef.current || !initialPrompt) {
      return
    }
    startedRef.current = true
    void ask(initialPrompt, initialContext)
    // 仅首次带入页面上下文提示时自动发起一次对话。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt])

  return (
    <section aria-label="全站 Agent 工作台" className={compact ? 'space-y-4' : 'space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-section font-semibold text-ink-primary">
          {compact ? '让 Agent 解读本页' : '告诉 Agent 你想完成什么评测任务'}
        </h2>
        <span className="rounded-pill bg-surface-subtle px-3 py-1 text-xs text-ink-secondary">
          {modelConfigured
            ? `共享模型已启用${modelApiKeyMask ? ` · ${modelApiKeyMask}` : ''}`
            : '站内确定性模式'}
        </span>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void ask(input)
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label className="sr-only" htmlFor={compact ? 'site-agent-input-compact' : 'site-agent-input'}>
          输入评测任务
        </label>
        <input
          id={compact ? 'site-agent-input-compact' : 'site-agent-input'}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={800}
          placeholder="例如：有哪些关于基准污染的知识条目？"
          className="min-h-11 flex-1 rounded-card border border-surface-border bg-surface-card px-4 text-body-sm text-ink-primary focus-ring"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse focus-ring"
        >
          {busy ? '执行中…' : '交给 Agent'}
        </button>
      </form>
      {!compact ? (
        <div className="flex flex-wrap gap-2">
          {quickTasks.map((task) => (
            <button
              key={task}
              type="button"
              onClick={() => { void ask(task) }}
              className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-card px-3 text-body-sm text-ink-primary hover:bg-surface-subtle focus-ring"
            >
              {task}
            </button>
          ))}
        </div>
      ) : null}
      {turns.length > 0 ? (
        <ol className="space-y-4">
          {turns.map((turn, index) => (
            <li key={`${index}-${turn.question}`} className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card">
              <p className="text-body-sm font-semibold text-ink-primary">{`问：${turn.question}`}</p>
              {turn.error ? (
                <p className="mt-2 text-body-sm text-brand-coral">{turn.error}</p>
              ) : turn.response ? (
                <div className="mt-3 space-y-3">
                  <p className="text-body-sm text-ink-secondary">{turn.response.reply}</p>
                  {turn.response.steps.length > 0 ? (
                    <ul className="space-y-1">
                      {turn.response.steps.map((step, stepIndex) => (
                        <li key={`${step.tool}-${stepIndex}`} className="text-xs text-ink-muted">
                          {`${step.status === 'done' ? '·' : '×'} ${step.label}：${step.detail}`}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {turn.response.evidence.length > 0 ? (
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {turn.response.evidence.map((evidence, evIndex) => (
                        <AgentEvidenceCard key={`${evidence.href}-${evIndex}`} evidence={evidence} />
                      ))}
                    </ul>
                  ) : null}
                  {turn.response.followUps.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {turn.response.followUps.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => { void ask(followUp) }}
                          className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-subtle px-3 text-xs text-ink-primary focus-ring"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-body-sm text-ink-muted">Agent 正在检索站内证据…</p>
              )}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  )
}
```

- [x] **T7-S4：运行测试确认通过**

Run: `npm test -- tests/components/site-agent-workspace.test.tsx && npm run lint && npm run typecheck`
Expected: PASS（3 tests）；lint / typecheck 无报错。

- [x] **T7-S5：本地提交（不勾选 checkbox）**

```bash
git add components/site-agent/evidence-card.tsx components/site-agent/workspace.tsx tests/components/site-agent-workspace.test.tsx
git commit -m "feat(site-agent): add agent workspace and evidence cards"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 8：T8 · 3.2 全局 Agent 抽屉与内容页上下文注入

- [x] T8 · 3.2 全局 Agent 抽屉与内容页上下文注入

**Files:**
- Create: `components/site-agent/events.ts`
- Create: `components/site-agent/drawer.tsx`
- Create: `components/site-agent/ask-this-page-button.tsx`
- Modify: `app/wiki/[slug]/page.tsx`（`<header>` 内注入按钮）
- Modify: `app/assistants/[slug]/page.tsx`（`<header>` 操作区注入按钮）
- Modify: `app/reviews/[slug]/page.tsx`（`<header>` 内注入按钮）
- Test: `tests/components/site-agent-drawer.test.tsx`
- Scope: 仅 `components/site-agent/` 抽屉/上下文入口与三个详情页的注入点；不改任何详情页数据查询。

**Interfaces:**
- Consumes: `SiteAgentWorkspace`（Task 7）、`SiteAgentPageContext`（Task 1）。
- Produces: `SITE_AGENT_OPEN_EVENT`、`SiteAgentOpenDetail`、`SiteAgentDrawer()`、`AskThisPageButton({ context })`。通过 `CustomEvent(SITE_AGENT_OPEN_EVENT, { detail })` 通信，不改写原页面表单或视图状态。

- [x] **T8-S1：写失败测试**

`tests/components/site-agent-drawer.test.tsx`：
```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'
import { SITE_AGENT_OPEN_EVENT } from '@/components/site-agent/events'
import { SiteAgentDrawer } from '@/components/site-agent/drawer'

describe('全局 Agent 抽屉与页面上下文注入', () => {
  it('未打开时不渲染遮罩或工作台', () => {
    expect(renderToStaticMarkup(<SiteAgentDrawer />)).toBe('')
  })

  it('内容页按钮通过统一事件携带类型、slug 与标题', () => {
    const html = renderToStaticMarkup(
      <AskThisPageButton context={{ type: 'wiki', slug: 'contamination', title: '基准污染' }} />,
    )
    expect(html).toContain('交给 Agent 解读本页')
    expect(html).toContain('min-h-11')
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/ask-this-page-button.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain(SITE_AGENT_OPEN_EVENT)
    expect(source).toContain('new CustomEvent')
  })

  it('抽屉监听打开事件并渲染紧凑型工作台与关闭控件', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-agent/drawer.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain('window.addEventListener')
    expect(source).toContain(SITE_AGENT_OPEN_EVENT)
    expect(source).toContain('<SiteAgentWorkspace')
    expect(source).toContain('compact')
    expect(source).toContain('aria-label="关闭 Agent 抽屉"')
  })

  it('三个内容详情页均提供「交给 Agent 解读本页」入口', () => {
    for (const relative of [
      '../../app/wiki/[slug]/page.tsx',
      '../../app/assistants/[slug]/page.tsx',
      '../../app/reviews/[slug]/page.tsx',
    ]) {
      const source = readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')
      expect(source, relative).toContain('<AskThisPageButton')
    }
  })
})
```

- [x] **T8-S2：运行测试确认失败**

Run: `npm test -- tests/components/site-agent-drawer.test.tsx`
Expected: FAIL（Cannot find modules）。

- [x] **T8-S3：写最小实现**

`components/site-agent/events.ts`：
```ts
import type { SiteAgentPageContext } from '@/lib/site-agent/types'

export const SITE_AGENT_OPEN_EVENT = 'site-agent:open'

export interface SiteAgentOpenDetail {
  context: SiteAgentPageContext
  prompt?: string
}
```

`components/site-agent/drawer.tsx`：
```tsx
'use client'

import { useEffect, useState } from 'react'
import type { SiteAgentPageContext } from '@/lib/site-agent/types'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from './events'
import { SiteAgentWorkspace } from './workspace'

export function SiteAgentDrawer() {
  const [open, setOpen] = useState(false)
  const [context, setContext] = useState<SiteAgentPageContext | undefined>(undefined)
  const [prompt, setPrompt] = useState<string | undefined>(undefined)

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<SiteAgentOpenDetail>).detail
      setContext(detail?.context)
      setPrompt(detail?.prompt)
      setOpen(true)
    }
    window.addEventListener(SITE_AGENT_OPEN_EVENT, onOpen)
    return () => window.removeEventListener(SITE_AGENT_OPEN_EVENT, onOpen)
  }, [])

  if (!open) {
    return null
  }

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-label="全站 Agent 抽屉"
      className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-lg overflow-y-auto border-l border-surface-border bg-surface-canvas p-4 shadow-hero sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-body-sm font-semibold text-ink-primary">全站 Agent</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭 Agent 抽屉"
          className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-3 text-body-sm text-ink-primary focus-ring"
        >
          关闭
        </button>
      </div>
      <SiteAgentWorkspace compact initialContext={context} initialPrompt={prompt} />
    </aside>
  )
}
```

`components/site-agent/ask-this-page-button.tsx`：
```tsx
'use client'

import type { SiteAgentPageContext } from '@/lib/site-agent/types'
import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from './events'

export function AskThisPageButton({ context }: { context: SiteAgentPageContext }) {
  const open = () => {
    const detail: SiteAgentOpenDetail = {
      context,
      prompt: context.title
        ? `请解读本页「${context.title}」并给出可复核证据`
        : '请解读本页内容并给出可复核证据',
    }
    window.dispatchEvent(new CustomEvent(SITE_AGENT_OPEN_EVENT, { detail }))
  }
  return (
    <button
      type="button"
      onClick={open}
      className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-4 text-sm font-semibold text-ink-inverse hover:bg-brand-teal focus-ring"
    >
      交给 Agent 解读本页
    </button>
  )
}
```

三个详情页的最小注入：
- `app/wiki/[slug]/page.tsx`：新增 `import { AskThisPageButton } from '@/components/site-agent/ask-this-page-button'`，在 `<h1 className="mt-4 text-2xl font-bold text-slate-900">{entry.title}</h1>` 之后插入：
```tsx
        <div className="mt-3">
          <AskThisPageButton context={{ type: 'wiki', slug: entry.slug, title: entry.title }} />
        </div>
```
- `app/assistants/[slug]/page.tsx`：新增同一 import，在 `<header>` 中 `<Link href="/compare" ...>对比助手</Link>` 之后插入：
```tsx
          <AskThisPageButton context={{ type: 'assistant_profile', slug: profile.slug, title: profile.title }} />
```
- `app/reviews/[slug]/page.tsx`：新增同一 import，在 `<h1 className="mt-4 text-2xl font-bold text-slate-900">{article.title}</h1>` 之后插入：
```tsx
        <div className="mt-3">
          <AskThisPageButton context={{ type: 'review_article', slug: article.slug, title: article.title }} />
        </div>
```

- [x] **T8-S4：运行测试确认通过**

Run: `npm test -- tests/components/site-agent-drawer.test.tsx && npm run lint && npm run typecheck`
Expected: PASS（4 tests）；lint / typecheck 无报错。

- [x] **T8-S5：本地提交（不勾选 checkbox）**

```bash
git add components/site-agent/events.ts components/site-agent/drawer.tsx components/site-agent/ask-this-page-button.tsx "app/wiki/[slug]/page.tsx" "app/assistants/[slug]/page.tsx" "app/reviews/[slug]/page.tsx" tests/components/site-agent-drawer.test.tsx
git commit -m "feat(site-agent): add global drawer and page context injection"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 9：T9 · 3.2/3.3 首页、导航、关于页接入与测试同步

- [x] T9 · 3.2/3.3 首页、导航、关于页接入与测试同步

**Files:**
- Modify: `app/page.tsx`
- Modify: `components/home/editorial-home.tsx`
- Modify: `components/site-header.tsx`
- Modify: `app/about/page.tsx`
- Test: `tests/components/editorial-home.test.tsx`
- Test: `tests/components/site-header.test.tsx`
- Test: `tests/app/about-page.test.tsx`
- Scope: 仅站点外壳与首页/关于页四个生产文件及三份对应测试；不改 `app/layout.tsx`、`tailwind.config.ts`、`lib/queries.ts`。

**Interfaces:**
- Consumes: `SiteAgentWorkspace`（Task 7）、`SiteAgentDrawer`（Task 8）、`SITE_AGENT_OPEN_EVENT`（Task 8）、`agentModelConnections` 掩码列。
- Produces: `EditorialHomeProps` 增加 `modelConfigured?: boolean` 与 `modelApiKeyMask?: string | null`；`SiteHeader` 主导航 `Agent` 指向 `/` 并提供抽屉触发；首页与关于页同步「网站即 Agent」说明。

- [x] **T9-S1：写失败测试（同步更新既有断言）**

`tests/components/editorial-home.test.tsx` 全量替换为：
```tsx
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialHome } from '@/components/home/editorial-home'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { ContentItem } from '@/lib/db/schema'
import type { CommunityTopicView } from '@/lib/community-queries'

const sampleItem: ContentItem = {
  id: 'c1', type: 'wiki', slug: 'concept-benchmark-composition',
  title: '评测集构成', status: 'published', createdAt: 0, updatedAt: 0,
  publishedAt: 0, summary: '由任务样本、期望输出、评分标准与元数据四部分构成。',
  tags: null, source: null, dataDate: null, aiGenerated: null, demo: null,
}

describe('EditorialHome 首页 Agent 工作台版式', () => {
  it('空库时首屏呈现 Agent 工作台、数据带与空态，且不抛错', () => {
    const html = renderToStaticMarkup(<EditorialHome publishedCount={0} items={[]} />)
    expect(html).toContain('中文 AI 购物助手评测平台')
    expect(html).toContain('告诉 Agent 你想完成什么评测任务')
    expect(html).toContain('快捷任务')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('Agent 工具与证据口径')
    expect(html).toContain('评测罗盘（九维度）')
    expect(html).toContain('还没有已发布的内容')
    expect(html).toContain('内容需经人工审核后才会出现在这里。')
    expect(html).toContain('>0<')
    expect(html).not.toContain('>32<')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html).toContain('href="/methodology"')
    expect(html).toContain('href="/about"')
    expect(html).not.toContain('href="/agent"')
  })

  it('有已发布内容时以图文卡片呈现，数据概览带随数量变化', () => {
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={7} items={[sampleItem]} modelConfigured modelApiKeyMask="****9876" />,
    )
    expect(html).toContain('>7<')
    expect(html).toContain('>9<')
    expect(html).toContain('>4<')
    expect(html).toContain('共享模型已启用 · ****9876')
    expect(html).toContain('href="/wiki/concept-benchmark-composition"')
    expect(html).toContain('评测集构成')
    expect(html).toContain('role="img"')
    expect(html).not.toContain('还没有已发布的内容')
  })

  it('传入已发布社区话题时在最新内容与发布审核说明之间呈现社区热议', () => {
    const topic: CommunityTopicView = {
      id: 't1', kind: 'topic', title: '决策质量维度怎么对比',
      body: '想讨论一下各助手在决策质量上的差异。',
      dimensionId: 'decision-quality', relatedContentId: null, status: 'published',
      createdAt: Date.UTC(2026, 11, 27, 4), updatedAt: Date.UTC(2026, 11, 27, 4),
      author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
      relatedContent: null,
    }
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={0} items={[]} communityTopics={[topic]} />,
    )
    expect(html).toContain('社区热议')
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('href="/community"')
    expect(html.indexOf('最新内容')).toBeLessThan(html.indexOf('社区热议'))
    expect(html.indexOf('社区热议')).toBeLessThan(html.indexOf('发布与审核说明'))
  })

  it('颜色仅来自 theme.extend 的 ink-inverse 系列，不使用内置白色工具类或字面色值', () => {
    const sourcePath = fileURLToPath(new URL('../../components/home/editorial-home.tsx', import.meta.url))
    const source = readFileSync(sourcePath, 'utf8')
    expect(source).not.toContain('text-white')
    expect(source).not.toContain('bg-white')
    expect(source).not.toContain('border-white')
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(source).toContain('text-ink-inverse')
  })
})
```

`tests/components/site-header.test.tsx`（仅更新首组导航断言，其余用例保持不变）：
```tsx
  it('以 Agent 为主入口并保留全部二级页面目标，移除独立 /agent 导航', () => {
    const html = renderToStaticMarkup(<SiteHeader user={null} />)
    for (const href of ['/', '/wiki', '/assistants', '/reviews', '/community', '/compare', '/methodology', '/about']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(html).not.toContain('href="/agent"')
    expect(html).toContain('Agent')
    expect(html).toContain('aria-label="打开 Agent 抽屉"')
    expect(html).toContain('totalk')
    expect(html).toContain('.ai')

    const source = readFileSync(
      fileURLToPath(new URL('../../components/site-header.tsx', import.meta.url)),
      'utf8',
    )
    expect(source.match(/NAV_ITEMS\.map/g)).toHaveLength(2)
  })
```

`tests/app/about-page.test.tsx`（仅更新第二组用例）：
```tsx
  it('含全站 Agent 与共享模型接入说明及独立运行记录口径', () => {
    const html = renderToStaticMarkup(<AboutPage />)
    expect(html).toContain('全站 Agent 与模型接入说明')
    expect(html).toContain('火山引擎方舟')
    expect(html).toContain('OpenAI 兼容')
    expect(html).toContain('加密存储')
    expect(html).toContain('掩码')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('不计入官方评分')
    expect(html).toContain('href="/admin/agent"')
  })
```

- [x] **T9-S2：运行测试确认失败**

Run: `npm test -- tests/components/editorial-home.test.tsx tests/components/site-header.test.tsx tests/app/about-page.test.tsx`
Expected: FAIL（首页断言 `告诉 Agent 你想完成什么评测任务`、导航 `aria-label="打开 Agent 抽屉"`、关于页 `全站 Agent 与模型接入说明` 均缺失）。

- [x] **T9-S3：写最小实现**

`app/page.tsx` 在既有 `loadContent` / `loadVisual` / `loadCommunityTopics` 后新增：
```ts
import { isNull } from 'drizzle-orm'
import { agentModelConnections } from '@/lib/db/schema'

async function loadModelState(): Promise<{
  modelConfigured: boolean
  modelApiKeyMask: string | null
}> {
  try {
    const row = getDb().select({
      apiKeyMask: agentModelConnections.apiKeyMask,
      status: agentModelConnections.status,
    }).from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .get()
    return {
      modelConfigured: Boolean(row && row.status === 'active'),
      modelApiKeyMask: row?.apiKeyMask ?? null,
    }
  } catch {
    return { modelConfigured: false, modelApiKeyMask: null }
  }
}
```
并替换 `HomePage` 为：
```tsx
export default async function HomePage() {
  const [items, visual, communityTopics, modelState] = await Promise.all([
    loadContent(),
    loadVisual(),
    loadCommunityTopics(),
    loadModelState(),
  ])
  return (
    <EditorialHome
      publishedCount={items.length}
      items={items}
      visualSeries={visual.series}
      preview={visual.preview}
      communityTopics={communityTopics}
      modelConfigured={modelState.modelConfigured}
      modelApiKeyMask={modelState.modelApiKeyMask}
    />
  )
}
```

`components/home/editorial-home.tsx` 变化时保留 `const stats` 块、九维度罗盘、评测洞察、最新内容、社区热议与发布审核说明顺序；从 imports 移除不再使用的 `CoverArt`（保留 `coverToneForIndex`）、增加 `import { SiteAgentWorkspace } from '@/components/site-agent/workspace'`，`EditorialHomeProps` 增加 `modelConfigured?: boolean` 与 `modelApiKeyMask?: string | null`，解构默认值 `modelConfigured = false`、`modelApiKeyMask = null`，并把 hero 的右列替换为 Agent 工作台、把原「Agent 能力带」替换为「Agent 工具与证据口径」：
```tsx
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-12">
            <p className="inline-flex rounded-pill bg-ink-inverse/10 px-3 py-1 text-xs font-semibold tracking-wide text-ink-inverse">
              前沿数据编辑部 · 中文 AI 购物助手评测
            </p>
            <h1 className="mt-5 text-hero font-semibold text-ink-inverse">
              中文 AI 购物助手评测平台
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-ink-inverse/90">
              totalk.ai 的整个网站就是你的评测 Agent：用自然语言检索已发布知识、核对官方评分、
              对比九维度证据，并在登录后执行自建 Harness。
            </p>
          </div>
        </div>
        <div className="border-t border-ink-inverse/15 bg-surface-canvas p-6 sm:p-10">
          <SiteAgentWorkspace
            modelConfigured={modelConfigured}
            modelApiKeyMask={modelApiKeyMask}
          />
        </div>
```
hero 统计带（`stats.map`）保持原样不改。把原 `<section aria-labelledby="agent-capabilities"> ... </section>` 整块替换为：
```tsx
      <section aria-labelledby="agent-capabilities">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="agent-capabilities" className="text-display font-semibold text-ink-primary">
              Agent 工具与证据口径
            </h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              快捷任务直接发起 Agent 对话；所有回答绑定已发布证据卡，示例预览与真实评分严格区分。
            </p>
          </div>
          <span className="text-body-sm font-medium text-brand-indigo">快捷任务</span>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: '已发布知识检索', description: '只读取通过审核并已发布的词条、档案与评测文章。', tone: 'bg-brand-indigo' },
            { title: '官方评分核对', description: '展示已发布维度评分与证据，无已发布评分时绝不臆造数值。', tone: 'bg-brand-teal' },
            { title: '示例预览标注', description: '真实评分不足时显式标注示例预览，不作为真实评测结论。', tone: 'bg-brand-amber' },
            { title: '社区与 Harness', description: '社区话题先审后显；登录后可让 Agent 执行自建 Harness。', tone: 'bg-brand-coral' },
          ].map((capability) => (
            <li key={capability.title} className="overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card">
              <div className={`h-1.5 w-full ${capability.tone}`} />
              <div className="p-5">
                <h3 className="text-base font-semibold text-ink-primary">{capability.title}</h3>
                <p className="mt-2 text-body-sm text-ink-secondary">{capability.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
```

`components/site-header.tsx`：
- imports 增加 `import { SiteAgentDrawer } from '@/components/site-agent/drawer'`、`import { SITE_AGENT_OPEN_EVENT, type SiteAgentOpenDetail } from '@/components/site-agent/events'`、`import type { SiteAgentPageContext } from '@/lib/site-agent/types'`；
- `NAV_ITEMS` 首项改为 `{ href: '/', label: 'Agent' }`，删除 `{ href: '/agent', label: 'AI 评测 Agent' }`（其余 7 项不变）；
- 新增组件：
```tsx
function AgentDrawerTrigger({ onNavigate }: { onNavigate?: () => void }) {
  const detail: SiteAgentOpenDetail = { context: { type: 'navigation' } }
  return (
    <button
      type="button"
      onClick={() => {
        onNavigate?.()
        window.dispatchEvent(new CustomEvent(SITE_AGENT_OPEN_EVENT, { detail }))
      }}
      aria-label="打开 Agent 抽屉"
      className="inline-flex min-h-11 items-center rounded-card bg-brand-coralLight px-3 text-sm font-semibold text-brand-ink hover:opacity-90 focus-ring"
    >
      唤起 Agent
    </button>
  )
}
```
（删除未使用的 `SiteAgentPageContext` import。）
- 桌面端在 `<CommunityAuthControls user={user} />` 之前插入 `<AgentDrawerTrigger />`；移动端在 `NAV_ITEMS.map` 的 `</ul>` 之前插入 `<li><AgentDrawerTrigger onNavigate={() => setOpen(false)} /></li>`；保留 `NAV_ITEMS.map` 两处。
- 在 `<header>` 结束标签前插入 `<SiteAgentDrawer />`。

`app/about/page.tsx`：将 `<Section title="AI 评测 Agent 与模型接入说明">` 整节替换为：
```tsx
      <Section title="全站 Agent 与模型接入说明">
        <p>
          totalk.ai 整个网站即评测 Agent：首页首屏、全站导航抽屉与任意内容页均可唤起 Agent，
          由它调用站内已发布知识库、官方评分、横向对比、方法论与社区话题，并附可点击证据卡。
        </p>
        <p className="mt-2">
          模型连接由站长在管理员后台一次配置并全站共享，支持火山引擎方舟订阅（预置 OpenAI 兼容端点与默认模型）
          以及自定义 OpenAI 兼容端点；服务端仅允许 https 或本机开发地址，API Key 在服务端加密存储，
          页面与接口仅返回末 4 位掩码或「是否配置」，不展示完整密钥或密文；匿名访客按 IP 限流，写入类操作仍需登录。
        </p>
        <p className="mt-2">
          未配置或模型不可用时，Agent 自动以站内确定性模式运行，仅给出已发布证据，不臆造数值；
          示例预览与真实评分严格区分。Harness 运行记录按账号独立保存，只用于个人复盘，不计入官方评分、榜单与横向对比矩阵。
        </p>
        <Link
          href="/admin/agent"
          className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo underline hover:text-brand-teal"
        >
          进入管理员共享模型设置
        </Link>
      </Section>
```

- [x] **T9-S4：运行测试确认通过**

Run: `npm test -- tests/components/editorial-home.test.tsx tests/components/site-header.test.tsx tests/app/about-page.test.tsx tests/lib/design-tokens.test.ts tests/app/root-layout.test.tsx && npm run lint && npm run typecheck && npm run build`
Expected: PASS（全部用例，含设计 token 与根布局回归）；lint / typecheck / build 均无报错。

- [x] **T9-S5：本地提交（不勾选 checkbox）**

```bash
git add app/page.tsx components/home/editorial-home.tsx components/site-header.tsx app/about/page.tsx tests/components/editorial-home.test.tsx tests/components/site-header.test.tsx tests/app/about-page.test.tsx
git commit -m "feat(site-agent): make home and navigation agent-first"
```

archived-with: 2027-01-01-website-as-agent
---

### Task 10：T10 · 4.1 全量验证与安全门禁

- [x] T10 · 4.1 全量验证与安全门禁

**Files:**
- Create: `tests/lib/site-agent/gates.test.ts`（可提交的门禁回归测试）
- Scope: 仅新增门禁测试并运行全量验证；不修改任何生产代码（如需修复则在当前 Task 内提交修复）。

**Interfaces:**
- Consumes: 全部前序 Task 产物。
- Produces: 零新增依赖、零新增表、`publishedOnly()` / 管理员鉴权 / 官方评分只读、前端零密钥的自动化门禁断言。

- [x] **T10-S1：写失败测试**

`tests/lib/site-agent/gates.test.ts`：
```ts
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

function root(relative: string): string {
  return fileURLToPath(new URL(`../../${relative}`, import.meta.url))
}

function source(relative: string): string {
  return readFileSync(root(relative), 'utf8')
}

describe('website-as-agent 硬边界门禁', () => {
  it('运行时依赖固定 6 项，无新增数据库迁移', () => {
    const pkg = JSON.parse(source('package.json')) as {
      dependencies: Record<string, string>
    }
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      'better-sqlite3', 'drizzle-orm', 'next', 'react', 'react-dom', 'zod',
    ])
    expect(readdirSync(root('drizzle')).filter((f) => f.endsWith('.sql'))).toEqual([
      '0000_silky_ikaris.sql', '0001_aspiring_morg.sql', '0002_community_identity.sql',
      '0003_community_interactions.sql', '0004_ai_eval_agent.sql',
    ])
  })

  it('未修改 publishedOnly、管理员鉴权与社区审核实现', () => {
    expect(source('lib/queries.ts')).toContain("return eq(contentItems.status, 'published')")
    expect(source('lib/admin-session.ts')).toContain('export function verifyAdminAction')
    expect(source('lib/community-moderation.ts')).toContain('export function checkCommunityContent')
  })

  it('未写入官方 assistant_scores，仅读取已发布评分', () => {
    for (const relative of ['lib/site-agent/tools.ts', 'app/api/site-agent/service.ts']) {
      const code = source(relative)
      expect(code).not.toMatch(/(insert|update)\(assistantScores\)/)
    }
  })

  it('前端组件不接触密钥明文或密文', () => {
    for (const file of readdirSync(root('components/site-agent'))) {
      const code = source(`components/site-agent/${file}`)
      expect(code).not.toContain('apiKeyCipher')
      expect(code).not.toContain('decryptApiKey')
      expect(code).not.toContain('encryptApiKey')
    }
  })
})
```

- [x] **T10-S2：运行测试确认失败**

Run: `npm test -- tests/lib/site-agent/gates.test.ts`
Expected: FAIL（Cannot find module `tests/lib/site-agent/gates.test.ts` / 文件不存在时 Vitest 无匹配测试而失败）。

- [x] **T10-S3：写最小实现**

`tests/lib/site-agent/gates.test.ts` 内容即 T10-S1 给出的完整测试，不改动任何生产代码或基线约束。

- [x] **T10-S4：全量验证**

Run:
```bash
npm run lint && npm run typecheck && npm test && npm run build && npx openspec validate website-as-agent --strict
```
Expected: 全部通过；`npm test` 覆盖前 9 个 Task 新增/更新的全部测试与既有 89 files / 441 tests 回归（总计应多于 441 tests，且无 skipped/failed）；`npm run build` 完成生产构建；OpenSpec 输出 `Change 'website-as-agent' is valid`。

Run:
```bash
git diff --stat c4fa917 && git status --short
```
Expected: 改动清单仅包含本计划列出的生产文件与测试；`package.json`、`package-lock.json`、`drizzle/`、`lib/queries.ts`、`lib/admin-session.ts`、`lib/community-moderation.ts`、`lib/db/schema.ts` 均无变更；无未跟踪临时文件。

- [x] **T10-S5：本地提交（不勾选 checkbox）**

```bash
git add tests/lib/site-agent/gates.test.ts
git commit -m "test(site-agent): add boundary guardrails and complete verification"
```

## 交付说明（不涉及代码提交）

- OpenSpec `tasks.md` 中 4.2（分支推送、合并 main、部署与线上复核）由发布负责人按仓库分支与发布流程执行；本计划不执行 `git push`、不合并、不勾选 checkbox。
- 部署前置确认：管理员在 `/admin/agent` 填入火山引擎 API Key 与模型名/Endpoint ID 后全站 Agent 进入模型增强模式；未配置时保持站内确定性模式可用。
