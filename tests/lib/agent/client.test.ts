// tests/lib/agent/client.test.ts
import { describe, expect, it, vi } from 'vitest'
import { AgentGatewayError, chatCompletion } from '@/lib/agent/client'

const API_KEY = 'ark-sk-super-secret-key-9876'
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3'

const REQUEST = {
  baseUrl: BASE_URL,
  apiKey: API_KEY,
  model: 'doubao-pro-32k',
  prompt: '请说出 1 + 1 的结果',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function successBody(content = '答案是 2'): Record<string, unknown> {
  return {
    choices: [{ message: { role: 'assistant', content } }],
    usage: { prompt_tokens: 12, completion_tokens: 5 },
  }
}

function fetchReturning(response: Response): typeof fetch {
  return vi.fn<typeof fetch>(async () => response)
}

describe('chatCompletion 成功路径', () => {
  it('出站请求禁止跟随重定向，避免鉴权头被转发到内网', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => jsonResponse(successBody()))
    await chatCompletion(REQUEST, { fetchImpl })
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      expect.objectContaining({ method: 'POST', redirect: 'error' }),
    )
  })

  it('按规范地址发送 POST 并解析内容与 token 用量', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => jsonResponse(successBody()))
    const now = vi.fn<() => number>()
      .mockReturnValueOnce(1000)
      .mockReturnValueOnce(1450)

    const result = await chatCompletion(REQUEST, { fetchImpl, now })

    expect(result).toEqual({
      content: '答案是 2',
      promptTokens: 12,
      completionTokens: 5,
      durationMs: 450,
    })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://ark.cn-beijing.volces.com/api/v3/chat/completions')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(String(init?.body))).toEqual({
      model: 'doubao-pro-32k',
      messages: [{ role: 'user', content: '请说出 1 + 1 的结果' }],
      temperature: 0.2,
    })
  })

  it('提供 system 时发送系统消息，地址已含 chat/completions 不重复拼接', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => jsonResponse(successBody('ok')))
    await chatCompletion({
      ...REQUEST,
      baseUrl: 'https://api.example.com/v1/chat/completions',
      system: '你是严谨的评测助手',
      timeoutMs: 5000,
    }, { fetchImpl })

    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.com/v1/chat/completions')
    expect(JSON.parse(String(init?.body)).messages).toEqual([
      { role: 'system', content: '你是严谨的评测助手' },
      { role: 'user', content: '请说出 1 + 1 的结果' },
    ])
  })
})

describe('chatCompletion 错误路径不泄露密钥', () => {
  it('HTTP 401 与 500 返回对应 status 的错误', async () => {
    for (const status of [401, 500]) {
      const error = await chatCompletion(REQUEST, {
        fetchImpl: fetchReturning(jsonResponse({ error: 'unauthorized' }, status)),
      }).catch((caught: unknown) => caught)
      expect(error).toBeInstanceOf(AgentGatewayError)
      if (error instanceof AgentGatewayError) {
        expect(error.status).toBe(status)
        expect(error.message).not.toContain(API_KEY)
        expect(error.message).not.toContain('Bearer')
      }
    }
  })

  it('超时返回 504 且错误消息不含密钥', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (_url, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    })
    const error = await chatCompletion({ ...REQUEST, timeoutMs: 10 }, { fetchImpl })
      .catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(AgentGatewayError)
    if (error instanceof AgentGatewayError) {
      expect(error.status).toBe(504)
      expect(error.message).not.toContain(API_KEY)
      expect(error.message).not.toContain('Bearer')
    }
  })

  it('断网异常与空 content 均抛出不含密钥的 AgentGatewayError', async () => {
    const offlineFetch = vi.fn<typeof fetch>(async () => {
      throw new Error('connect ECONNREFUSED')
    })
    const offlineError = await chatCompletion(REQUEST, { fetchImpl: offlineFetch })
      .catch((caught: unknown) => caught)
    expect(offlineError).toBeInstanceOf(AgentGatewayError)
    if (offlineError instanceof AgentGatewayError) {
      expect(offlineError.status).toBe(0)
      expect(offlineError.message).not.toContain(API_KEY)
    }

    const emptyError = await chatCompletion(REQUEST, {
      fetchImpl: fetchReturning(jsonResponse(successBody('   '))),
    }).catch((caught: unknown) => caught)
    expect(emptyError).toBeInstanceOf(AgentGatewayError)
    if (emptyError instanceof AgentGatewayError) {
      expect(emptyError.status).toBe(502)
      expect(emptyError.message).not.toContain(API_KEY)
    }
  })

  it('非法 baseUrl 抛出 AgentGatewayError 且不泄露密钥', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => jsonResponse(successBody()))
    const error = await chatCompletion({ ...REQUEST, baseUrl: 'http://evil.example.com/v1' }, { fetchImpl })
      .catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(AgentGatewayError)
    expect(fetchImpl).not.toHaveBeenCalled()
    if (error instanceof AgentGatewayError) {
      expect(error.message).not.toContain(API_KEY)
    }
  })
})
