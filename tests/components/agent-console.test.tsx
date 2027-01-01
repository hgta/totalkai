import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentConnectionView, AgentRunItemView, AgentRunView } from '@/lib/agent/queries'
import type { AgentFormState } from '@/app/agent/form-state'
import tailwindConfig from '@/tailwind.config'
import { applyProviderPreset, DEFAULT_AGENT_CASES } from '@/components/agent/presets'
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'

const mocks = vi.hoisted(() => ({
  states: [] as AgentFormState[],
  callCount: 0,
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: (_action: unknown, initialState: AgentFormState) => {
      const state = mocks.states[mocks.callCount] ?? initialState
      mocks.callCount += 1
      return [state, () => {}, false] as const
    },
  }
})
vi.mock('@/app/agent/actions', () => ({
  createConnectionAction: vi.fn(),
  deleteConnectionAction: vi.fn(),
  testConnectionAction: vi.fn(),
  runHarnessAction: vi.fn(),
  deleteRunAction: vi.fn(),
}))

import { AgentConsole } from '@/components/agent/agent-console'

const CONNECTION: AgentConnectionView = {
  id: 'conn-1',
  name: '火山主力订阅',
  providerType: 'volcengine',
  baseUrl: VOLCENGINE_ARK_BASE_URL,
  modelId: 'doubao-pro-32k',
  apiKeyMask: '****3210',
  status: 'active',
  isShared: false,
  lastCheckedAt: 1_700_000_000_000,
  lastError: null,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
}

const SHARED_CONNECTION: AgentConnectionView = {
  ...CONNECTION,
  id: 'conn-shared',
  name: '平台共享演示端点',
  isShared: true,
  status: 'error',
  lastError: '连接超时',
}

const RUN: AgentRunView = {
  id: 'run-1',
  userId: 'u1',
  connectionId: 'conn-1',
  connectionName: '火山主力订阅',
  scoringMode: 'keyword',
  status: 'completed',
  total: 3,
  completed: 3,
  failed: 0,
  passRate: 67,
  averageScore: 75.5,
  totalDurationMs: 1234,
  totalTokens: 456,
  createdAt: 1_700_000_010_000,
}

const RUN_ITEM: AgentRunItemView = {
  id: 'item-1',
  runId: 'run-1',
  caseIndex: 0,
  title: '关键词覆盖',
  prompt: '简述评测要点',
  modelOutput: '包含评分口径与证据',
  score: 80,
  passed: true,
  reason: '命中 2/2 个预期关键词',
  error: null,
  durationMs: 300,
  promptTokens: 100,
  completionTokens: 50,
}

const RUN_RESULT = {
  run: RUN,
  items: [
    RUN_ITEM,
    { ...RUN_ITEM, id: 'item-2', caseIndex: 1, title: '错误处理', score: null, passed: false, error: '模型调用失败', reason: null, modelOutput: '' },
  ],
}

function renderConsole(overrides: {
  connections?: AgentConnectionView[]
  runs?: AgentRunView[]
  runItemsByRunId?: Record<string, AgentRunItemView[]>
  isAdmin?: boolean
  states?: AgentFormState[]
} = {}): string {
  mocks.states = overrides.states ?? []
  return renderToStaticMarkup(
    <AgentConsole
      connections={overrides.connections ?? [CONNECTION]}
      runs={overrides.runs ?? [RUN]}
      runItemsByRunId={overrides.runItemsByRunId ?? { 'run-1': [RUN_ITEM] }}
      isAdmin={overrides.isAdmin ?? false}
    />,
  )
}

describe('AgentConsole 控制台', () => {
  beforeEach(() => {
    mocks.states = []
    mocks.callCount = 0
  })

  it('展示身份卡能力说明与连接数、运行次数、最近平均分指标', () => {
    const html = renderConsole()
    expect(html).toContain('AI 评测 Agent')
    expect(html).toContain('火山引擎订阅')
    expect(html).toContain('自定义大模型')
    expect(html).toContain('自建 Harness')
    expect(html).toContain('独立运行记录')
    expect(html).toContain('连接数')
    expect(html).toContain('运行次数')
    expect(html).toContain('最近平均分')
    expect(html).toContain('75.5')
  })

  it('连接表单包含全部字段、提供方预设、掩码与测试/删除操作', () => {
    const html = renderConsole({ connections: [CONNECTION, SHARED_CONNECTION] })
    expect(html).toContain('name="name"')
    expect(html).toContain('name="providerType"')
    expect(html).toContain('name="baseUrl"')
    expect(html).toContain('name="modelId"')
    expect(html).toContain('name="apiKey"')
    expect(html).toContain('火山引擎方舟')
    expect(html).toContain('自定义 OpenAI 兼容')
    expect(html).toContain('****3210')
    expect(html).toContain('共享')
    expect(html).toContain('连接超时')
    expect(html).toContain('测试连接')
    expect(html).toContain('删除')
    expect(html).toContain('min-h-11')
    expect(html).toContain('focus-ring')
  })

  it('切换提供方时自动填入火山引擎预设，自定义端点不覆盖用户输入', () => {
    expect(applyProviderPreset('volcengine', '')).toBe(VOLCENGINE_ARK_BASE_URL)
    expect(applyProviderPreset('volcengine', 'https://custom.example.com/v1')).toBe(VOLCENGINE_ARK_BASE_URL)
    expect(applyProviderPreset('openai-compatible', 'https://custom.example.com/v1')).toBe('https://custom.example.com/v1')
    expect(applyProviderPreset('openai-compatible', '')).toBe('')
  })

  it('评测执行台提供 3 条默认可编辑用例与评分方式，并以 cases JSON 提交', () => {
    const html = renderConsole()
    expect(DEFAULT_AGENT_CASES).toHaveLength(3)
    expect(html).toContain('评测执行台')
    expect(html).toContain('name="connectionId"')
    expect(html).toContain('name="scoringMode"')
    expect(html).toContain('关键词要点')
    expect(html).toContain('LLM 裁判')
    expect(html).toContain('name="cases"')
    expect(html).toContain('预期关键词')
    expect(html).toContain('评分标准')
    expect(html).toContain(DEFAULT_AGENT_CASES[0].title)
    expect(html).toContain(DEFAULT_AGENT_CASES[1].title)
    expect(html).toContain(DEFAULT_AGENT_CASES[2].title)
  })

  it('运行结果展示汇总指标与逐条明细，反馈区域使用 role="alert"', () => {
    const html = renderConsole({
      states: [
        { status: 'success', message: '连接已创建' },
        { status: 'success', message: '评测执行完成', result: RUN_RESULT },
      ],
    })
    expect(html).toContain('role="alert"')
    expect(html).toContain('连接已创建')
    expect(html).toContain('评测执行完成')
    expect(html).toContain('通过率')
    expect(html).toContain('平均分')
    expect(html).toContain('耗时')
    expect(html).toContain('Token')
    expect(html).toContain('67%')
    expect(html).toContain('75.5')
    expect(html).toContain('关键词覆盖')
    expect(html).toContain('包含评分口径与证据')
    expect(html).toContain('命中 2/2 个预期关键词')
    expect(html).toContain('模型调用失败')
  })

  it('运行历史展示时间、连接、评分方式、通过率、平均分、耗时，支持展开明细与删除', () => {
    const html = renderConsole({
      runs: [{ ...RUN, scoringMode: 'llm-judge' }],
      states: [
        { status: 'error', message: '模型连接失败', fieldErrors: { apiKey: 'API Key 无效' } },
        { status: 'idle', message: '' },
      ],
    })
    expect(html).toContain('运行历史')
    expect(html).toContain('火山主力订阅')
    expect(html).toContain('LLM 裁判')
    expect(html).toContain('67%')
    expect(html).toContain('75.5')
    expect(html).toContain('1234')
    expect(html).toContain('展开明细')
    expect(html).toContain('删除')
    expect(html).toContain('API Key 无效')
  })

  it('仅使用 tailwind.config.ts theme.extend token，无硬编码色值', () => {
    const dir = fileURLToPath(new URL('../../components/agent/', import.meta.url))
    const files = readdirSync(dir).filter((name) => name.endsWith('.tsx'))
    expect(files.length).toBeGreaterThan(1)

    const colors = tailwindConfig.theme.extend.colors as Record<string, Record<string, string>>
    const allowed = new Set<string>()
    for (const [group, palette] of Object.entries(colors)) {
      for (const name of Object.keys(palette)) {
        allowed.add(`${group}-${name}`)
      }
    }

    for (const file of files) {
      const source = readFileSync(`${dir}${file}`, 'utf8')
      expect(source, `${file} 不应含硬编码色值`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(source, `${file} 不应含 text-white`).not.toContain('text-white')
      expect(source, `${file} 不应含 bg-white`).not.toContain('bg-white')
      expect(source, `${file} 不应含 border-white`).not.toContain('border-white')

      const colorClasses = source.matchAll(/\b(?:text|bg|border|ring|from|to)-(?:brand|surface|ink)-[a-zA-Z]+/g)
      for (const match of colorClasses) {
        const token = match[0]
        const name = token.slice(token.indexOf('-') + 1)
        expect(allowed.has(name), `${file} 的颜色 token ${token} 应来自 tailwind.config.ts theme.extend.colors`).toBe(true)
      }
    }
  })
})
