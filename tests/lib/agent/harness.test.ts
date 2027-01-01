// tests/lib/agent/harness.test.ts
import { describe, expect, it, vi } from 'vitest'
import { AgentGatewayError, chatCompletion, type ChatCompletionResult } from '@/lib/agent/client'
import { executeHarness, type HarnessConnectionConfig, type HarnessInput } from '@/lib/agent/harness'
import type { EvalCaseInput } from '@/lib/agent/validation'

const API_KEY = 'ark-sk-harness-secret-4321'
const JUDGE_KEY = 'ark-sk-judge-secret-8765'
const CONNECTION: HarnessConnectionConfig = {
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  apiKey: API_KEY,
  model: 'doubao-pro-32k',
  name: '火山方舟',
}
const JUDGE_CONNECTION: HarnessConnectionConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: JUDGE_KEY,
  model: 'judge-model',
  name: '裁判模型',
}

const CASES: EvalCaseInput[] = [
  {
    title: '自我介绍',
    prompt: '请介绍自己',
    rubric: '包含问候语与身份说明',
    expectedKeywords: ['你好', '助手'],
  },
  {
    title: '无关回答',
    prompt: '请说出天气',
    rubric: '说明天气情况',
    expectedKeywords: ['你好', '助手'],
  },
]

function completion(content: string, overrides: Partial<ChatCompletionResult> = {}): ChatCompletionResult {
  return {
    content,
    promptTokens: 10,
    completionTokens: 5,
    durationMs: 20,
    ...overrides,
  }
}

function keywordResult(content: string): ChatCompletionResult {
  return completion(content)
}

describe('executeHarness keyword 模式', () => {
  it('按预期关键词命中率四舍五入计分，≥60 通过，并汇总统计', async () => {
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('你好，我是智能助手'))
      .mockResolvedValueOnce(keywordResult('今天天气不错'))
    let clock = 1000
    const now = () => clock

    const result = await executeHarness(
      { connection: CONNECTION, scoringMode: 'keyword', cases: CASES },
      { chat, now },
    )

    expect(chat).toHaveBeenCalledTimes(2)
    expect(chat).toHaveBeenNthCalledWith(1, {
      baseUrl: CONNECTION.baseUrl,
      apiKey: API_KEY,
      model: CONNECTION.model,
      prompt: CASES[0]?.prompt,
    })
    expect(result).toMatchObject({
      status: 'completed',
      total: 2,
      completed: 2,
      failed: 0,
      passRate: 50,
      averageScore: 50,
      totalDurationMs: 40,
      totalTokens: 30,
    })
    expect(result.items).toHaveLength(2)
    expect(result.items[0]).toMatchObject({
      caseIndex: 0,
      title: '自我介绍',
      prompt: '请介绍自己',
      modelOutput: '你好，我是智能助手',
      score: 100,
      passed: true,
      error: null,
      durationMs: 20,
      promptTokens: 10,
      completionTokens: 5,
    })
    expect(result.items[1]).toMatchObject({
      caseIndex: 1,
      title: '无关回答',
      modelOutput: '今天天气不错',
      score: 0,
      passed: false,
      error: null,
    })
  })

  it('忽略关键词大小写并按四舍五入取整，2/3 命中得 67 分通过', async () => {
    const cases: EvalCaseInput[] = [
      { title: '大小写混合', prompt: '问候', rubric: '', expectedKeywords: ['Hello', 'World', 'AI'] },
      { title: '三分之一命中', prompt: '问候', rubric: '', expectedKeywords: ['Alpha', 'Beta', 'Gamma'] },
    ]
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('HELLO world!'))
      .mockResolvedValueOnce(keywordResult('only alpha'))

    const result = await executeHarness(
      { connection: CONNECTION, scoringMode: 'keyword', cases },
      { chat },
    )

    expect(result.items[0]?.score).toBe(67)
    expect(result.items[0]?.passed).toBe(true)
    expect(result.items[1]?.score).toBe(33)
    expect(result.items[1]?.passed).toBe(false)
    expect(result.averageScore).toBe(50)
    expect(result.passRate).toBe(50)
  })

  it('单条失败不中断其余用例，错误脱敏且失败耗时计入汇总', async () => {
    const cases: EvalCaseInput[] = [...CASES, {
      title: '第三条',
      prompt: '请总结',
      rubric: '',
      expectedKeywords: ['你好'],
    }]
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('你好，我是助手'))
      .mockRejectedValueOnce(new Error(`401 unauthorized: Bearer ${API_KEY}`))
      .mockResolvedValueOnce(keywordResult('你好！'))
    let clock = 1000
    const now = () => {
      clock += 100
      return clock
    }

    const result = await executeHarness(
      { connection: CONNECTION, scoringMode: 'keyword', cases },
      { chat, now },
    )

    expect(chat).toHaveBeenCalledTimes(3)
    expect(result.status).toBe('completed')
    expect(result.completed).toBe(2)
    expect(result.failed).toBe(1)
    expect(result.passRate).toBe(67)
    expect(result.averageScore).toBe(100)
    expect(result.totalDurationMs).toBe(140)
    expect(result.totalTokens).toBe(30)
    expect(result.items[1]).toMatchObject({
      caseIndex: 1,
      modelOutput: null,
      score: null,
      passed: false,
      reason: null,
      durationMs: 100,
      promptTokens: 0,
      completionTokens: 0,
    })
    expect(result.items[1]?.error).toBeTruthy()
    expect(result.items[1]?.error).not.toContain(API_KEY)
    expect(result.items[1]?.error).not.toContain('Bearer')
    expect(JSON.stringify(result)).not.toContain(API_KEY)
    expect(result.items[2]?.score).toBe(100)
    expect(result.items[2]?.passed).toBe(true)
  })

  it('全部用例失败时状态为 failed 并保留每条错误明细', async () => {
    const chat = vi.fn<typeof chatCompletion>()
      .mockRejectedValue(new AgentGatewayError('模型服务返回错误（HTTP 401）', 401))
    const now = () => 1000

    const result = await executeHarness(
      { connection: CONNECTION, scoringMode: 'keyword', cases: [CASES[0] as EvalCaseInput] },
      { chat, now },
    )

    expect(result.status).toBe('failed')
    expect(result.completed).toBe(0)
    expect(result.failed).toBe(1)
    expect(result.passRate).toBe(0)
    expect(result.averageScore).toBe(0)
    expect(result.items[0]?.error).toContain('HTTP 401')
    expect(result.items[0]?.modelOutput).toBeNull()
  })
})

describe('executeHarness llm-judge 模式', () => {
  it('使用裁判连接发送含 rubric 与模型原始输出的 JSON 提示并解析分数', async () => {
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('你好，我是智能助手'))
      .mockResolvedValueOnce(completion('{"score": 88, "reason": "准确覆盖评分标准"}', {
        promptTokens: 30,
        completionTokens: 12,
        durationMs: 60,
      }))

    const result = await executeHarness(
      {
        connection: CONNECTION,
        scoringMode: 'llm-judge',
        cases: [CASES[0] as EvalCaseInput],
        judge: JUDGE_CONNECTION,
      },
      { chat },
    )

    expect(chat).toHaveBeenCalledTimes(2)
    const judgeReq = chat.mock.calls[1]?.[0]
    expect(judgeReq?.baseUrl).toBe(JUDGE_CONNECTION.baseUrl)
    expect(judgeReq?.apiKey).toBe(JUDGE_KEY)
    expect(judgeReq?.model).toBe(JUDGE_CONNECTION.model)
    expect(judgeReq?.prompt).toContain('包含问候语与身份说明')
    expect(judgeReq?.prompt).toContain('你好，我是智能助手')
    expect(judgeReq?.prompt).toContain('JSON')
    expect(result.items[0]).toMatchObject({
      modelOutput: '你好，我是智能助手',
      score: 88,
      passed: true,
      reason: '准确覆盖评分标准',
      error: null,
      durationMs: 20,
      promptTokens: 10,
      completionTokens: 5,
    })
    expect(result.totalTokens).toBe(15)
    expect(result.averageScore).toBe(88)
    expect(result.passRate).toBe(100)
  })

  it('未传 judge 时复用被测连接，非法 JSON 与超范围分数降级为 unscored', async () => {
    const cases: EvalCaseInput[] = [
      { title: '合法高分', prompt: 'p1', rubric: 'r1', expectedKeywords: ['x'] },
      { title: '非法 JSON', prompt: 'p2', rubric: 'r2', expectedKeywords: ['x'] },
      { title: '超范围分数', prompt: 'p3', rubric: 'r3', expectedKeywords: ['x'] },
      { title: '缺少分数', prompt: 'p4', rubric: 'r4', expectedKeywords: ['x'] },
    ]
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('答案一'))
      .mockResolvedValueOnce(completion('{"score": 75, "reason": "符合要求"}'))
      .mockResolvedValueOnce(keywordResult('答案二'))
      .mockResolvedValueOnce(completion('不是合法 JSON'))
      .mockResolvedValueOnce(keywordResult('答案三'))
      .mockResolvedValueOnce(completion('{"score": 120, "reason": "过高"}'))
      .mockResolvedValueOnce(keywordResult('答案四'))
      .mockResolvedValueOnce(completion('{"reason": "没有分数"}'))

    const result = await executeHarness(
      { connection: CONNECTION, scoringMode: 'llm-judge', cases },
      { chat },
    )

    for (const judgeCall of [1, 3, 5, 7]) {
      expect(chat.mock.calls[judgeCall]?.[0].apiKey).toBe(API_KEY)
      expect(chat.mock.calls[judgeCall]?.[0].model).toBe(CONNECTION.model)
    }
    expect(result.status).toBe('completed')
    expect(result.completed).toBe(4)
    expect(result.failed).toBe(0)
    expect(result.passRate).toBe(25)
    expect(result.averageScore).toBe(75)
    expect(result.items[0]).toMatchObject({ score: 75, passed: true, reason: '符合要求' })
    for (const index of [1, 2, 3]) {
      expect(result.items[index]).toMatchObject({
        score: null,
        passed: false,
        reason: '裁判输出无法解析',
        error: null,
        modelOutput: `答案${'一二三四'[index]}`,
      })
    }
  })

  it('裁判调用失败时记录脱敏错误且不中断后续用例', async () => {
    const chat = vi.fn<typeof chatCompletion>()
      .mockResolvedValueOnce(keywordResult('原始回答'))
      .mockRejectedValueOnce(new Error(`judge down for ${JUDGE_KEY}`))
      .mockResolvedValueOnce(keywordResult('第二条原始回答'))
      .mockResolvedValueOnce(completion('{"score": 60, "reason": "刚好合格"}'))

    const result = await executeHarness(
      {
        connection: CONNECTION,
        scoringMode: 'llm-judge',
        cases: CASES,
        judge: JUDGE_CONNECTION,
      },
      { chat },
    )

    expect(result.status).toBe('completed')
    expect(result.items[0]?.error).toBeTruthy()
    expect(result.items[0]?.error).not.toContain(JUDGE_KEY)
    expect(result.items[0]?.score).toBeNull()
    expect(result.items[0]?.passed).toBe(false)
    expect(result.items[1]).toMatchObject({ score: 60, passed: true, error: null })
    expect(JSON.stringify(result)).not.toContain(JUDGE_KEY)
  })
})
