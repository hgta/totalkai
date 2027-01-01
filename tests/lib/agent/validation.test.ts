// tests/lib/agent/validation.test.ts
import { describe, expect, it } from 'vitest'
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'
import {
  connectionSchema,
  evalCaseSchema,
  parseConnectionInput,
  parseEvalCaseInput,
  parseRunInput,
  runSchema,
} from '@/lib/agent/validation'

const CONNECTION = {
  name: '火山方舟主力',
  providerType: 'volcengine',
  baseUrl: VOLCENGINE_ARK_BASE_URL,
  modelId: 'doubao-pro-32k',
  apiKey: 'ark-sk-secret-value',
}

const EVAL_CASE = {
  title: '准确性用例',
  prompt: '请解释大语言模型的 temperature 参数作用',
  rubric: '回答准确、条理清晰',
  expectedKeywords: ['随机性', '采样'],
}

describe('模型连接输入校验', () => {
  it('合法连接通过并默认使用火山引擎预设地址', () => {
    const result = parseConnectionInput({
      name: '  火山方舟主力  ',
      providerType: 'volcengine',
      modelId: ' doubao-pro-32k ',
      apiKey: ' ark-sk-secret-value ',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({
        name: '火山方舟主力',
        providerType: 'volcengine',
        baseUrl: VOLCENGINE_ARK_BASE_URL,
        modelId: 'doubao-pro-32k',
        apiKey: 'ark-sk-secret-value',
      })
    }
    expect(connectionSchema.safeParse(CONNECTION).success).toBe(true)
  })

  it('自定义 https 与本机开发地址通过并规范化尾斜杠', () => {
    const httpsResult = parseConnectionInput({
      ...CONNECTION,
      providerType: 'openai-compatible',
      baseUrl: 'https://api.example.com/v1/',
    })
    expect(httpsResult.success).toBe(true)
    if (httpsResult.success) {
      expect(httpsResult.data.baseUrl).toBe('https://api.example.com/v1')
    }
    expect(parseConnectionInput({
      ...CONNECTION,
      baseUrl: 'http://localhost:8000/v1',
    }).success).toBe(true)
  })

  it('拒绝外部明文 http 与 javascript: 协议', () => {
    for (const baseUrl of ['http://api.example.com/v1', 'http://192.168.1.8/v1', 'javascript:alert(1)']) {
      const result = parseConnectionInput({ ...CONNECTION, baseUrl })
      expect(result.success, baseUrl).toBe(false)
      if (!result.success) {
        expect(result.fieldErrors.baseUrl).toBeDefined()
      }
    }
  })

  it('名称、提供方、模型名与 API Key 超界时给出字段错误', () => {
    expect(parseConnectionInput({ ...CONNECTION, name: '' }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, name: '名'.repeat(61) }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, providerType: 'unknown' }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, modelId: '' }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, modelId: 'm'.repeat(121) }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, apiKey: '' }).success).toBe(false)
    expect(parseConnectionInput({ ...CONNECTION, apiKey: 'k'.repeat(301) }).success).toBe(false)
  })
})

describe('评测用例输入校验', () => {
  it('合法用例通过，rubric 可省略', () => {
    const result = parseEvalCaseInput({ title: '用例', prompt: '问题', expectedKeywords: ['关键词'] })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.rubric).toBe('')
    }
    expect(evalCaseSchema.safeParse(EVAL_CASE).success).toBe(true)
  })

  it('提示词、评分标准与标题长度受限', () => {
    expect(parseEvalCaseInput({ ...EVAL_CASE, title: '' }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, title: '题'.repeat(121) }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, prompt: '' }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, prompt: '字'.repeat(2001) }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, rubric: '字'.repeat(1001) }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, rubric: '字'.repeat(1000) }).success).toBe(true)
  })

  it('预期关键词需 1–8 个且每个 1–60 字符', () => {
    expect(parseEvalCaseInput({ ...EVAL_CASE, expectedKeywords: [] }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, expectedKeywords: ['k'.repeat(61)] }).success).toBe(false)
    expect(parseEvalCaseInput({ ...EVAL_CASE, expectedKeywords: [' '] }).success).toBe(false)
    expect(parseEvalCaseInput({
      ...EVAL_CASE,
      expectedKeywords: Array.from({ length: 9 }, (_, i) => `关键词${i}`),
    }).success).toBe(false)
    expect(parseEvalCaseInput({
      ...EVAL_CASE,
      expectedKeywords: Array.from({ length: 8 }, (_, i) => `关键词${i}`),
    }).success).toBe(true)
  })
})

describe('评测运行输入校验', () => {
  const RUN = {
    connectionId: 'conn-1',
    scoringMode: 'keyword',
    cases: [EVAL_CASE],
  }

  it('合法运行通过，支持两种评分方式', () => {
    expect(parseRunInput(RUN).success).toBe(true)
    expect(parseRunInput({ ...RUN, scoringMode: 'llm-judge' }).success).toBe(true)
    expect(runSchema.safeParse({ ...RUN, cases: Array.from({ length: 8 }, () => EVAL_CASE) }).success).toBe(true)
  })

  it('连接、评分方式与用例数量非法时拒绝', () => {
    expect(parseRunInput({ ...RUN, connectionId: '' }).success).toBe(false)
    expect(parseRunInput({ ...RUN, scoringMode: 'other' }).success).toBe(false)
    expect(parseRunInput({ ...RUN, cases: [] }).success).toBe(false)
    expect(parseRunInput({ ...RUN, cases: Array.from({ length: 9 }, () => EVAL_CASE) }).success).toBe(false)
    expect(parseRunInput({ ...RUN, cases: [{ ...EVAL_CASE, prompt: '' }] }).success).toBe(false)
  })
})
