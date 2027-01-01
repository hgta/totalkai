// lib/agent/client.ts
import { resolveChatCompletionsUrl } from './providers'

/** 模型网关调用失败时抛出的错误，status 为 HTTP 状态码；网络或配置错误为 0，超时为 504。 */
export class AgentGatewayError extends Error {
  readonly status: number

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options)
    this.name = 'AgentGatewayError'
    this.status = status
  }
}

export interface ChatCompletionRequest {
  baseUrl: string
  apiKey: string
  model: string
  prompt: string
  system?: string
  timeoutMs?: number
}

export interface ChatCompletionDeps {
  fetchImpl?: typeof fetch
  now?: () => number
}

export interface ChatCompletionResult {
  content: string
  promptTokens: number
  completionTokens: number
  durationMs: number
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function toTokenCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0
}

function extractContent(body: Record<string, unknown>): string | null {
  const choices: unknown[] = Array.isArray(body.choices) ? body.choices : []
  const first = asRecord(choices[0])
  const message = first ? asRecord(first.message) : null
  const content = message?.content
  return typeof content === 'string' && content.trim().length > 0 ? content : null
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

/**
 * 调用 OpenAI 兼容 chat completions 端点。
 * 错误消息只包含可读原因，不输出 API Key 或请求头原文。
 */
export async function chatCompletion(
  req: ChatCompletionRequest,
  deps: ChatCompletionDeps = {},
): Promise<ChatCompletionResult> {
  const now = deps.now ?? Date.now
  const startedAt = now()
  let url: string
  try {
    url = resolveChatCompletionsUrl(req.baseUrl)
  } catch (error) {
    throw new AgentGatewayError('模型服务地址不合法，仅支持 https 或本机开发地址', 0, { cause: error })
  }

  const messages: Array<{ role: string; content: string }> = []
  const system = req.system?.trim()
  if (system) {
    messages.push({ role: 'system', content: system })
  }
  messages.push({ role: 'user', content: req.prompt })

  const requestedTimeout = req.timeoutMs ?? 30_000
  const timeoutMs = Math.max(1, Math.min(
    Number.isFinite(requestedTimeout) ? requestedTimeout : 30_000,
    2_147_483_647,
  ))
  const signal = AbortSignal.timeout(timeoutMs)

  let response: Response
  try {
    response = await (deps.fetchImpl ?? globalThis.fetch)(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${req.apiKey}`,
      },
      body: JSON.stringify({ model: req.model, messages, temperature: 0.2 }),
      signal,
      // 禁止跟随重定向，避免外部端点把带鉴权头的 POST 转向内网地址。
      redirect: 'error',
    })
  } catch (error) {
    if (signal.aborted || isTimeoutError(error)) {
      throw new AgentGatewayError('模型服务请求超时，请稍后重试', 504, { cause: error })
    }
    throw new AgentGatewayError('模型服务连接失败，请检查地址与网络', 0, { cause: error })
  }

  const durationMs = Math.max(0, now() - startedAt)
  if (!response.ok) {
    throw new AgentGatewayError(`模型服务返回错误（HTTP ${response.status}）`, response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    throw new AgentGatewayError('模型服务返回内容无法解析', 502, { cause: error })
  }
  const body = asRecord(payload)
  const content = body ? extractContent(body) : null
  if (content === null) {
    throw new AgentGatewayError('模型服务返回内容为空或格式不正确', 502)
  }
  const usage = body ? asRecord(body.usage) : null
  return {
    content,
    promptTokens: toTokenCount(usage?.prompt_tokens),
    completionTokens: toTokenCount(usage?.completion_tokens),
    durationMs,
  }
}
