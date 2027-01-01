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
  /** 原始用户消息，用于校验高风险工具是否具备显式意图。 */
  message?: string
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
