// lib/agent/harness.ts
import { chatCompletion, type ChatCompletionResult } from './client'
import type { EvalCaseInput } from './validation'

/** 单条模型连接的调用参数；密钥由调用方解密后仅在服务端内存中使用。 */
export interface HarnessConnectionConfig {
  baseUrl: string
  apiKey: string
  model: string
  name?: string
}

export interface HarnessInput {
  connection: HarnessConnectionConfig
  scoringMode: 'keyword' | 'llm-judge'
  cases: EvalCaseInput[]
  judge?: HarnessConnectionConfig
}

export interface HarnessItemResult {
  caseIndex: number
  title: string
  prompt: string
  modelOutput: string | null
  score: number | null
  passed: boolean
  reason: string | null
  error: string | null
  durationMs: number
  promptTokens: number
  completionTokens: number
}

export interface HarnessResult {
  status: 'completed' | 'failed'
  total: number
  completed: number
  failed: number
  passRate: number
  averageScore: number
  totalDurationMs: number
  totalTokens: number
  items: HarnessItemResult[]
}

export interface HarnessDeps {
  chat?: typeof chatCompletion
  now?: () => number
}

const PASS_SCORE = 60
const UNSCORED_REASON = '裁判输出无法解析'

/** 错误消息脱敏：剔除连接密钥与 Bearer 凭据，避免写库或返回时泄露。 */
function safeErrorMessage(error: unknown, secrets: string[]): string {
  let message = error instanceof Error ? error.message : String(error)
  for (const secret of secrets) {
    if (secret) {
      message = message.split(secret).join('***')
    }
  }
  message = message.replace(/Bearer\s+\S+/gi, '凭据已隐藏')
  return message.trim() || '模型服务调用失败'
}

function toNonNegativeInt(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/** 关键词命中率四舍五入为 0-100 整数分，大小写不敏感。 */
function keywordScore(output: string, keywords: string[]): { score: number; matched: number } {
  if (keywords.length === 0) {
    return { score: 0, matched: 0 }
  }
  const lower = output.toLowerCase()
  let matched = 0
  for (const keyword of keywords) {
    if (lower.includes(keyword.toLowerCase())) {
      matched++
    }
  }
  return { score: Math.round((matched / keywords.length) * 100), matched }
}

/** 构造仅要求返回 JSON 的裁判提示，包含评分标准与模型原始输出。 */
function buildJudgePrompt(item: EvalCaseInput, modelOutput: string): string {
  return [
    '你是严格的模型评测裁判，请仅输出一个 JSON 对象，格式为 {"score": 0-100 的数值, "reason": "简短中文理由"}。',
    `用例标题：${item.title}`,
    `评测提示词：${item.prompt}`,
    `评分标准：${item.rubric || '依据用例目标判断回答质量'}`,
    `模型原始输出：\n${modelOutput}`,
    '请依据评分标准给模型原始输出打分，不要输出 JSON 以外的文字。',
  ].join('\n')
}

/** 解析裁判 JSON，分数越界、类型错误或 JSON 非法时返回 null。 */
function parseJudgeResult(content: string): { score: number; reason: string } | null {
  const trimmed = content.trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null
    }
    const record = parsed as Record<string, unknown>
    const score = record.score
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) {
      return null
    }
    const reason = typeof record.reason === 'string' ? record.reason.trim() : ''
    return { score, reason: reason || '裁判未给出理由' }
  } catch {
    return null
  }
}

/**
 * 逐条执行评测用例并汇总结果。
 * 单条调用失败只记录该条错误并继续，汇总按全部条目计算通过率与平均分。
 */
export async function executeHarness(
  input: HarnessInput,
  deps: HarnessDeps = {},
): Promise<HarnessResult> {
  const chat = deps.chat ?? chatCompletion
  const now = deps.now ?? Date.now
  const secrets = [input.connection.apiKey, input.judge?.apiKey].filter((key): key is string => Boolean(key))
  const items: HarnessItemResult[] = []

  for (const [caseIndex, caseItem] of input.cases.entries()) {
    const startedAt = now()
    let output: ChatCompletionResult
    try {
      output = await chat({
        baseUrl: input.connection.baseUrl,
        apiKey: input.connection.apiKey,
        model: input.connection.model,
        prompt: caseItem.prompt,
      })
    } catch (error) {
      items.push({
        caseIndex,
        title: caseItem.title,
        prompt: caseItem.prompt,
        modelOutput: null,
        score: null,
        passed: false,
        reason: null,
        error: safeErrorMessage(error, secrets),
        durationMs: Math.max(0, toNonNegativeInt(now() - startedAt)),
        promptTokens: 0,
        completionTokens: 0,
      })
      continue
    }

    let score: number | null = null
    let passed = false
    let reason: string | null = null
    let error: string | null = null

    if (input.scoringMode === 'keyword') {
      const scored = keywordScore(output.content, caseItem.expectedKeywords)
      score = scored.score
      passed = score >= PASS_SCORE
      reason = `命中 ${scored.matched}/${caseItem.expectedKeywords.length} 个预期关键词`
    } else {
      const judge = input.judge ?? input.connection
      try {
        const judged = await chat({
          baseUrl: judge.baseUrl,
          apiKey: judge.apiKey,
          model: judge.model,
          prompt: buildJudgePrompt(caseItem, output.content),
        })
        const parsed = parseJudgeResult(judged.content)
        if (parsed) {
          score = parsed.score
          reason = parsed.reason
          passed = score >= PASS_SCORE
        } else {
          reason = UNSCORED_REASON
        }
      } catch (judgeError) {
        error = safeErrorMessage(judgeError, secrets)
        reason = UNSCORED_REASON
      }
    }

    items.push({
      caseIndex,
      title: caseItem.title,
      prompt: caseItem.prompt,
      modelOutput: output.content,
      score,
      passed,
      reason,
      error,
      durationMs: toNonNegativeInt(output.durationMs),
      promptTokens: toNonNegativeInt(output.promptTokens),
      completionTokens: toNonNegativeInt(output.completionTokens),
    })
  }

  const total = items.length
  const failed = items.filter((item) => item.error !== null).length
  const completed = total - failed
  const passedCount = items.filter((item) => item.passed).length
  const scores = items.map((item) => item.score).filter((score): score is number => score !== null)
  const passRate = total > 0 ? Math.round((passedCount / total) * 100) : 0
  const averageScore = scores.length > 0
    ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
    : 0
  const totalDurationMs = items.reduce((sum, item) => sum + item.durationMs, 0)
  const totalTokens = items.reduce((sum, item) => sum + item.promptTokens + item.completionTokens, 0)

  return {
    status: completed === 0 ? 'failed' : 'completed',
    total,
    completed,
    failed,
    passRate,
    averageScore,
    totalDurationMs,
    totalTokens,
    items,
  }
}
