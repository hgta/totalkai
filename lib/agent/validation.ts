// lib/agent/validation.ts
import { z } from 'zod'
import { VOLCENGINE_ARK_BASE_URL, isAllowedEndpoint, normalizeBaseUrl } from './providers'

type AgentField =
  | 'name'
  | 'providerType'
  | 'baseUrl'
  | 'modelId'
  | 'apiKey'
  | 'title'
  | 'prompt'
  | 'rubric'
  | 'expectedKeywords'
  | 'connectionId'
  | 'scoringMode'
  | 'cases'
export type AgentFieldErrors = Partial<Record<AgentField, string>>
export type AgentParseResult<T> = { success: true; data: T } | { success: false; fieldErrors: AgentFieldErrors }

function toFieldErrors(issues: z.core.$ZodIssue[]): AgentFieldErrors {
  const errors: AgentFieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0] as AgentField | undefined
    if (field && !errors[field]) {
      errors[field] = issue.message
    }
  }
  return errors
}

function parseWith<T>(schema: z.ZodType<T>, raw: unknown): AgentParseResult<T> {
  const parsed = schema.safeParse(raw)
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, fieldErrors: toFieldErrors(parsed.error.issues) }
}

const baseUrlSchema = z.string().trim()
  .default(VOLCENGINE_ARK_BASE_URL)
  .refine(isAllowedEndpoint, '模型服务地址仅允许 https 或本机开发地址')
  .transform((value) => normalizeBaseUrl(value))

export const connectionSchema = z.object({
  name: z.string().trim().min(1, '连接名称不能为空').max(60, '连接名称不超过 60 个字符'),
  providerType: z.enum(['volcengine', 'openai-compatible'], { message: '提供方类型不支持' }),
  baseUrl: baseUrlSchema,
  modelId: z.string().trim().min(1, '模型名不能为空').max(120, '模型名不超过 120 个字符'),
  apiKey: z.string().trim().min(1, 'API Key 不能为空').max(300, 'API Key 不超过 300 个字符'),
})

export const evalCaseSchema = z.object({
  title: z.string().trim().min(1, '用例标题不能为空').max(120, '用例标题不超过 120 个字符'),
  prompt: z.string().trim().min(1, '评测提示词不能为空').max(2000, '评测提示词不超过 2000 个字符'),
  rubric: z.string().trim().max(1000, '评分标准不超过 1000 个字符').default(''),
  expectedKeywords: z.array(
    z.string().trim().min(1, '预期关键词不能为空').max(60, '预期关键词不超过 60 个字符'),
  ).min(1, '至少填写 1 个预期关键词').max(8, '最多填写 8 个预期关键词'),
})

export const runSchema = z.object({
  connectionId: z.string().trim().min(1, '请选择模型连接').max(128, '连接标识不合法'),
  scoringMode: z.enum(['keyword', 'llm-judge'], { message: '评分方式必须为 keyword 或 llm-judge' }),
  cases: z.array(evalCaseSchema).min(1, '至少填写 1 条评测用例').max(8, '单次最多执行 8 条评测用例'),
})

export type ConnectionInput = z.infer<typeof connectionSchema>
export type EvalCaseInput = z.infer<typeof evalCaseSchema>
export type RunInput = z.infer<typeof runSchema>

export function parseConnectionInput(raw: unknown): AgentParseResult<ConnectionInput> {
  return parseWith(connectionSchema, raw)
}

export function parseEvalCaseInput(raw: unknown): AgentParseResult<EvalCaseInput> {
  return parseWith(evalCaseSchema, raw)
}

export function parseRunInput(raw: unknown): AgentParseResult<RunInput> {
  return parseWith(runSchema, raw)
}
