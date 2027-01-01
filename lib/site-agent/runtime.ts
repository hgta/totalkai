import type { AppDb } from '@/lib/db/client'
import { contextKeywordFrom, planDeterministic, planWithModel } from './planner'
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

function keywordFromMessage(message: string): string {
  return message
    .replace(/[，。！？!?、；;：:]/g, ' ')
    .replace(/(请问|帮我|给我|看一下|查一下|有哪些关于|有什么关于|关于|有哪些|什么|哪些|如何|怎么|的知识条目|知识条目|词条|的文章|文章|的文档|文档|的资料|资料|的内容|内容|吗|呢|啊)/g, ' ')
    .trim()
    .slice(0, 80)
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
    message: input.message,
  }
  const secrets = [input.model.apiKey]
  const plan = input.model.configured
    ? await (deps.planWithModelImpl ?? planWithModel)({
        message: input.message,
        context: input.context,
        model: input.model,
      })
    : planDeterministic(input.message, input.context)

  const keyword = keywordFromMessage(input.message)
  const contextKeyword = contextKeywordFrom(input.context)
  const calls = plan.modelUsed
    ? plan.calls
    : plan.calls.map((call) => {
        if (call.tool !== 'search_knowledge') {
          return call
        }
        const fromContext = call.origin === 'context' && Boolean(contextKeyword)
        return {
          ...call,
          args: { ...call.args, query: fromContext ? contextKeyword : (keyword || call.args.query) },
        }
      })

  const steps: AgentStep[] = []
  const evidence: AgentEvidence[] = []
  const seen = new Set<string>()
  for (let round = 0; round < MAX_PLANNING_ROUNDS && steps.length < MAX_TOOL_CALLS; round++) {
    const call = calls.find((candidate) => !seen.has(candidate.tool))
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
