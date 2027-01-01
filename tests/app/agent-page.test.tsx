import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CommunityUserView } from '@/lib/community-auth'
import type { AgentConnectionView, AgentRunItemView, AgentRunView } from '@/lib/agent/queries'

const SECRET_KEY = 'sk-ark-supersecret-9876543210'
const CIPHER_TEXT = 'v1:0011223344556677:aabbccddeeff:99887766'

const mocks = vi.hoisted(() => ({
  user: null as CommunityUserView | null,
  connections: [] as AgentConnectionView[],
  runs: [] as AgentRunView[],
  runDetails: {} as Record<string, AgentRunItemView[]>,
  isAdmin: false,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  getDb: vi.fn(() => ({ stub: 'db' })),
  verifyAdminAction: vi.fn(() => false),
  listConnectionsForUser: vi.fn((_db: unknown, _userId: string) => [] as AgentConnectionView[]),
  listRunsForUser: vi.fn((_db: unknown, _userId: string, _limit?: number) => [] as AgentRunView[]),
  getRunWithItemsForUser: vi.fn(
    (_db: unknown, _userId: string, _runId: string) => null as { run: AgentRunView; items: AgentRunItemView[] } | null,
  ),
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const, message: '' }, () => {}, false] as const,
  }
})
vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  usePathname: () => '/agent',
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined }),
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-secret' }) }))
vi.mock('@/lib/admin-session', () => ({
  SESSION_COOKIE: 'totalk_admin',
  verifyAdminAction: mocks.verifyAdminAction,
}))
vi.mock('@/lib/db/client', () => ({ getDb: mocks.getDb }))
vi.mock('@/lib/community-auth', () => ({ getCurrentUser: async () => mocks.user }))
vi.mock('@/lib/agent/queries', () => ({
  listConnectionsForUser: mocks.listConnectionsForUser,
  listRunsForUser: mocks.listRunsForUser,
  getRunWithItemsForUser: mocks.getRunWithItemsForUser,
}))
vi.mock('@/app/agent/actions', () => ({
  createConnectionAction: vi.fn(),
  deleteConnectionAction: vi.fn(),
  testConnectionAction: vi.fn(),
  runHarnessAction: vi.fn(),
  deleteRunAction: vi.fn(),
}))

import AgentPage from '@/app/agent/page'
import { VOLCENGINE_ARK_BASE_URL } from '@/lib/agent/providers'

const ALICE: CommunityUserView = {
  id: 'u1',
  username: 'alice_01',
  nickname: '爱丽丝',
  avatarSeed: 'u1',
  bio: '',
  createdAt: 1_700_000_000_000,
}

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

describe('/agent 页面', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.connections = []
    mocks.runs = []
    mocks.runDetails = {}
    mocks.isAdmin = false
    mocks.redirect.mockClear()
    mocks.getDb.mockClear()
    mocks.verifyAdminAction.mockClear()
    mocks.verifyAdminAction.mockReturnValue(false)
    mocks.listConnectionsForUser.mockImplementation(() => mocks.connections)
    mocks.listRunsForUser.mockImplementation(() => mocks.runs)
    mocks.getRunWithItemsForUser.mockImplementation((_db: unknown, _userId: string, runId: string) => {
      const items = mocks.runDetails[runId]
      const run = mocks.runs.find((candidate) => candidate.id === runId)
      return items && run ? { run, items } : null
    })
  })

  it('未登录访问重定向 /login，且不读取任何连接或运行数据', async () => {
    await expect(AgentPage()).rejects.toThrow('NEXT_REDIRECT:/login')
    expect(mocks.redirect).toHaveBeenCalledWith('/login')
    expect(mocks.getDb).not.toHaveBeenCalled()
    expect(mocks.listConnectionsForUser).not.toHaveBeenCalled()
    expect(mocks.listRunsForUser).not.toHaveBeenCalled()
  })

  it('已登录用户渲染身份卡、密钥掩码、连接列表与运行历史', async () => {
    mocks.user = ALICE
    mocks.connections = [{ ...CONNECTION }]
    mocks.runs = [{ ...RUN }]
    mocks.runDetails = { 'run-1': [{ ...RUN_ITEM }] }

    const html = renderToStaticMarkup(await AgentPage())

    expect(html).toContain('AI 评测 Agent')
    expect(html).toContain('火山主力订阅')
    expect(html).toContain('****3210')
    expect(html).toContain('doubao-pro-32k')
    expect(html).toContain('火山主力订阅')
    expect(html).toContain('67%')
    expect(html).toContain('75.5')
    expect(mocks.getDb).toHaveBeenCalledTimes(1)
    expect(mocks.listConnectionsForUser).toHaveBeenCalledWith(expect.anything(), 'u1')
    expect(mocks.listRunsForUser).toHaveBeenCalledWith(expect.anything(), 'u1', 20)
    expect(mocks.getRunWithItemsForUser).toHaveBeenCalledWith(expect.anything(), 'u1', 'run-1')
  })

  it('页面输出不含完整 API Key 或密文', async () => {
    mocks.user = ALICE
    mocks.connections = [{
      ...CONNECTION,
      apiKeyMask: '****3210',
    }]
    mocks.runs = [{ ...RUN }]

    const html = renderToStaticMarkup(await AgentPage())
    expect(html).toContain('****3210')
    expect(html).not.toContain(SECRET_KEY)
    expect(html).not.toContain(CIPHER_TEXT)
    expect(html).not.toMatch(/v1:[0-9a-f]+:[0-9a-f]+:[0-9a-f]+/)
  })

  it('仅管理员可见共享连接选项', async () => {
    mocks.user = ALICE
    const userHtml = renderToStaticMarkup(await AgentPage())
    expect(userHtml).not.toContain('共享给全站')

    mocks.isAdmin = true
    mocks.verifyAdminAction.mockReturnValue(true)
    const adminHtml = renderToStaticMarkup(await AgentPage())
    expect(adminHtml).toContain('共享给全站')
  })
})
