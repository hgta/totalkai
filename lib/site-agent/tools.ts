import { chatCompletion } from '@/lib/agent/client'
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
export const MAX_HARNESS_CASES = 3
const HARNESS_INTENT_PATTERN = /(运行|执行|跑).*(harness|评测用例|用例)/i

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
        href: `/assistants/${p.slug}`,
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
      return { summary: '当前没有匹配的已发布助手档案，无已发布真实评分，不提供推测分数。', evidence: [] }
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
          href: `/assistants/${target.slug}`,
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
        href: `/assistants/${target.slug}`,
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
        href: `/reviews/${item.slug}`,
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
      evidence: [
        makeEvidence({
          title: '九维度评测方法论',
          summary: '评分口径与证据要求统一定义，方法论页可查看完整说明。',
          href: '/methodology',
          source: 'published-content',
        }),
        ...EVALUATION_DIMENSIONS.map((dim) => makeEvidence({
          title: `${dim.name} · 评分口径`,
          summary: dim.criteria,
          href: `/wiki?dimension=${dim.id}`,
          source: 'published-content',
          metrics: { evidence: dim.evidence },
        })),
      ],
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
    if (!HARNESS_INTENT_PATTERN.test(ctx.message ?? '')) {
      return {
        summary: '仅当用户消息明确要求运行 Harness 评测时才允许执行，已跳过以避免误触发写入与出站调用。',
        evidence: [],
      }
    }
    if (Array.isArray(args.cases) && args.cases.length > MAX_HARNESS_CASES) {
      return {
        summary: `单次最多执行 ${MAX_HARNESS_CASES} 条 Harness 用例，请缩减后重试。`,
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
    const result = await executeHarness(
      {
        connection: { baseUrl: ctx.model.baseUrl, apiKey: ctx.model.apiKey, model: ctx.model.model },
        scoringMode: parsed.data.scoringMode,
        cases: parsed.data.cases,
      },
      { chat: (req) => chatCompletion({ ...req, timeoutMs: 15_000 }) },
    )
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
