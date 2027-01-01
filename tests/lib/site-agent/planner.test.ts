import { describe, expect, it, vi } from 'vitest'
import { MAX_TOOL_CALLS, planDeterministic, planWithModel } from '@/lib/site-agent/planner'
import { SITE_AGENT_SYSTEM_PROMPT } from '@/lib/site-agent/prompts'
import type { SiteAgentModelConnection } from '@/lib/site-agent/types'

const MODEL: SiteAgentModelConnection = {
  configured: true,
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  apiKey: 'ark-sk-planner-secret-1234',
  model: 'doubao-pro-32k',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('站点 Agent 规划器', () => {
  it('确定性规则按意图选择工具并限制调用数', () => {
    const plan = planDeterministic('有哪些关于基准污染的知识条目？')
    expect(plan.modelUsed).toBe(false)
    expect(plan.calls[0]?.tool).toBe('search_knowledge')
    expect(plan.calls[0]?.args.query).toContain('基准污染')
    expect(plan.calls.length).toBeLessThanOrEqual(MAX_TOOL_CALLS)

    expect(planDeterministic('对比助手的九维度评分').calls.map((c) => c.tool))
      .toContain('compare_assistants')
    expect(planDeterministic('运行 harness 评测用例').calls.map((c) => c.tool))
      .toContain('run_harness')
  })

  it('带入知识库页面上下文并注入检索调用', () => {
    const plan = planDeterministic('这个说法可靠吗', {
      type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
    })
    expect(plan.calls.some((c) => c.tool === 'search_knowledge')).toBe(true)
    expect(plan.calls[0]).toMatchObject({
      tool: 'search_knowledge',
      origin: 'context',
      args: { query: '基准污染', limit: 3 },
    })
  })

  it('页面上下文不挤掉用户显式对比与评分工具，且保留上下文检索', () => {
    const plan = planDeterministic('对比已发布助手的九维度评分', {
      type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
    })
    expect(plan.calls.map((c) => c.tool)).toEqual([
      'compare_assistants', 'show_scores', 'search_knowledge',
    ])
    expect(plan.calls[2]).toMatchObject({
      origin: 'context',
      args: { query: '基准污染', limit: 3 },
    })
    expect(plan.calls.length).toBeLessThanOrEqual(MAX_TOOL_CALLS)
  })

  it('模型返回合法 tool_calls 时按模型规划执行且提示词包含证据约束', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => jsonResponse({
      choices: [{
        message: {
          tool_calls: [{
            id: 'call_1',
            type: 'function',
            function: { name: 'show_scores', arguments: '{"assistant":"购物助手甲"}' },
          }],
        },
      }],
    }))
    const plan = await planWithModel(
      { message: '购物助手甲得分多少', model: MODEL },
      { fetchImpl: fetchSpy },
    )
    expect(plan.modelUsed).toBe(true)
    expect(plan.degradedReason).toBeNull()
    expect(plan.calls).toEqual([{ tool: 'show_scores', args: { assistant: '购物助手甲' } }])
    const [url, init] = fetchSpy.mock.calls[0] ?? []
    expect(url).toBe('https://ark.cn-beijing.volces.com/api/v3/chat/completions')
    const body = JSON.parse(String(init?.body)) as {
      messages: Array<{ role: string; content: string }>
      tools: Array<{ function: { name: string } }>
    }
    expect(body.messages[0]?.content).toBe(SITE_AGENT_SYSTEM_PROMPT)
    expect(body.messages[1]?.content).toContain('购物助手甲得分多少')
    expect(body.tools.map((t) => t.function.name)).toContain('search_knowledge')
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${MODEL.apiKey}`)
    expect(JSON.stringify(init?.headers)).not.toContain('v1:')
  })

  it('模型未配置、返回错误或无工具调用时自动降级且不泄露密钥', async () => {
    const unconfigured = await planWithModel({
      message: '评测方法论是什么',
      model: { ...MODEL, configured: false },
    })
    expect(unconfigured.modelUsed).toBe(false)
    expect(unconfigured.degradedReason).toBe('共享模型未配置')

    const failed = await planWithModel(
      { message: '评测方法论是什么', model: MODEL },
      { fetchImpl: vi.fn<typeof fetch>(async () => jsonResponse({ error: 'bad key' }, 401)) },
    )
    expect(failed.modelUsed).toBe(false)
    expect(failed.degradedReason).toContain('确定性模式')
    expect(JSON.stringify(failed)).not.toContain(MODEL.apiKey)

    const empty = await planWithModel(
      { message: '评测方法论是什么', model: MODEL },
      { fetchImpl: vi.fn<typeof fetch>(async () => jsonResponse({ choices: [{ message: { content: '你好' } }] })) },
    )
    expect(empty.modelUsed).toBe(false)
    expect(empty.calls[0]?.tool).toBeTruthy()
  })
})
