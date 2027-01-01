// components/agent/presets.ts
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'
import type { AgentRunItemView } from '@/lib/agent/queries'

/** 内置默认评测用例：覆盖事实、结构与中文表达三类基础能力。 */
export const DEFAULT_AGENT_CASES = [
  {
    title: '要点覆盖',
    prompt: '请用三条要点说明一次可复现的模型评测应包含哪些环节。',
    rubric: '是否包含用例设计、评分口径与结果复核，表述清晰。',
    expectedKeywords: ['用例', '评分', '复核'],
  },
  {
    title: '中文表达',
    prompt: '用简洁的中文解释「通过率」与「平均分」的区别。',
    rubric: '是否区分达标比例与分数均值，不混淆两个指标。',
    expectedKeywords: ['通过率', '平均分'],
  },
  {
    title: '风险提示',
    prompt: '模型输出可能存在偏差时，评测报告应补充哪些说明？',
    rubric: '是否提到样本范围、失败原因与人工复核。',
    expectedKeywords: ['样本', '失败', '人工'],
  },
] as const

/** 切换模型提供方时自动填入火山引擎预设；切到自定义端点清空方舟地址避免误提交。 */
export function applyProviderPreset(
  providerType: 'volcengine' | 'openai-compatible',
  currentBaseUrl: string,
): string {
  if (providerType === 'volcengine') {
    return VOLCENGINE_ARK_BASE_URL
  }
  return currentBaseUrl === VOLCENGINE_ARK_BASE_URL ? '' : currentBaseUrl
}

/** 固定东八区时间格式，避免服务端与浏览器时区差异导致水合不一致。 */
export function formatRunDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp))
}

export interface RunSummary {
  runId: string | null
  passRate: number
  averageScore: number
  totalDurationMs: number
  totalTokens: number
  items: AgentRunItemView[]
}

/** 兼容 Server Action 汇总结果与含明细的运行对象，统一为展示结构。 */
export function normalizeRunResult(result: unknown): RunSummary | null {
  if (typeof result !== 'object' || result === null) {
    return null
  }
  const raw = result as Record<string, unknown>
  const run = typeof raw.run === 'object' && raw.run !== null
    ? (raw.run as Record<string, unknown>)
    : raw
  const number = (value: unknown): number => (
    typeof value === 'number' && Number.isFinite(value) ? value : 0
  )
  const items = Array.isArray(raw.items)
    ? (raw.items as AgentRunItemView[])
    : []
  return {
    runId: typeof run.runId === 'string' ? run.runId : (typeof run.id === 'string' ? run.id : null),
    passRate: number(run.passRate),
    averageScore: number(run.averageScore),
    totalDurationMs: number(run.totalDurationMs),
    totalTokens: number(run.totalTokens),
    items,
  }
}

export function scoringModeLabel(mode: 'keyword' | 'llm-judge'): string {
  return mode === 'keyword' ? '关键词要点' : 'LLM 裁判'
}
