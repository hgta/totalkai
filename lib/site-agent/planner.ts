import { resolveChatCompletionsUrl } from '@/lib/agent/providers'
import { SITE_AGENT_TOOLS } from './tools'
import { SITE_AGENT_SYSTEM_PROMPT } from './prompts'
import type { SiteAgentModelConnection, SiteAgentPageContext } from './types'

export const MAX_TOOL_CALLS = 3

export interface PlannedToolCall {
  tool: string
  args: Record<string, unknown>
  /** 标明由页面上下文注入，避免运行时被用户消息关键词覆盖。 */
  origin?: 'context'
}

/** 从页面上下文标题或 slug 清洗出可用于检索已发布词条的关键词。 */
export function contextKeywordFrom(context?: SiteAgentPageContext): string {
  if (!context) {
    return ''
  }
  const raw = context.title?.trim() || context.slug?.replace(/-/g, ' ').trim() || ''
  return raw
    .replace(/[「」『』【】《》"'“”‘’]/g, ' ')
    .replace(/[，。！？!?、；;：:]/g, ' ')
    .replace(/(请解读本页|解读本页|当前页面|本页)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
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
  const contextKeyword = contextKeywordFrom(context)
  const userCalls: PlannedToolCall[] = []
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(text)) {
      const fromContext = rule.tool === 'search_knowledge' && Boolean(contextKeyword) && (
        Boolean(context?.title && text.includes(context.title)) ||
        Boolean(context?.slug && text.toLowerCase().includes(context.slug.replace(/-/g, ' ').toLowerCase()))
      )
      userCalls.push({
        tool: rule.tool,
        args: intentArgs(rule.tool, text),
        ...(fromContext ? { origin: 'context' as const } : {}),
      })
    }
  }
  const contextCall: PlannedToolCall | null = context?.slug
    && !userCalls.some((call) => call.tool === 'search_knowledge')
    ? {
        tool: 'search_knowledge',
        args: { query: contextKeyword || context.slug.replace(/-/g, ' '), limit: 3 },
        origin: 'context',
      }
    : null
  if (userCalls.length === 0) {
    return {
      calls: [
        contextCall ?? { tool: 'search_knowledge', args: { query: text.slice(0, 80), limit: 5 } },
        { tool: 'explain_methodology', args: {} },
      ],
      modelUsed: false,
      degradedReason: null,
    }
  }
  // 上下文检索排在用户显式工具之后并预留 1 个名额，不抢占对比/评分等意图。
  const calls = contextCall
    ? [...userCalls.slice(0, MAX_TOOL_CALLS - 1), contextCall]
    : userCalls.slice(0, MAX_TOOL_CALLS)
  return { calls, modelUsed: false, degradedReason: null }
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
