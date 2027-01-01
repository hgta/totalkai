// tests/app/agent-actions.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decryptApiKey } from '@/lib/agent/crypto'
import { createConnection, createRunWithItems } from '@/lib/agent/queries'
import { SESSION_COOKIE, signSession } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, type CommunityUserView } from '@/lib/community-auth'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  dbCalls: 0,
  currentUser: null as CommunityUserView | null,
  revalidatePath: vi.fn(),
  sessionSecret: 'test-session-secret-at-least-16',
}))

vi.mock('@/lib/db/client', () => ({
  getDb: () => {
    state.dbCalls++
    return state.db
  },
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name)
      ? { name, value: state.cookies.get(name)! }
      : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
    delete: (name: string) => state.cookies.delete(name),
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('@/lib/community-auth', () => ({
  COMMUNITY_SESSION_COOKIE: 'totalk_community',
  getCurrentUser: async () => state.currentUser,
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: state.sessionSecret }) }))

import {
  createConnectionAction,
  deleteConnectionAction,
  deleteRunAction,
  runHarnessAction,
  testConnectionAction,
} from '@/app/agent/actions'
import { INITIAL_AGENT_FORM_STATE } from '@/app/agent/form-state'

const ALICE: CommunityUserView = {
  id: 'alice-id',
  username: 'alice_01',
  nickname: '爱丽丝',
  avatarSeed: 'alice-id',
  bio: '',
  createdAt: 1,
}
const BOB: CommunityUserView = {
  id: 'bob-id',
  username: 'bob_02',
  nickname: '鲍勃',
  avatarSeed: 'bob-id',
  bio: '',
  createdAt: 1,
}
const API_KEY = 'ark-sk-agent-action-secret-9876'
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3'
const LOGIN_ERROR = '请先登录后再使用 AI 评测 Agent'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureAgentHarnessTables(db)
  for (const user of [ALICE, BOB]) {
    db.insert(schema.communityUsers).values({
      id: user.id,
      email: `${user.username}@example.com`,
      username: user.username,
      nickname: user.nickname,
      passwordHash: 'scrypt$aa$bb',
      avatarSeed: user.avatarSeed,
      createdAt: user.createdAt,
      updatedAt: user.createdAt,
    }).run()
  }
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    fd.set(key, value)
  }
  return fd
}

function connectionForm(overrides: Record<string, string> = {}): FormData {
  return form({
    name: '豆包连接',
    providerType: 'volcengine',
    baseUrl: BASE_URL,
    modelId: 'doubao-pro-32k',
    apiKey: API_KEY,
    shared: 'false',
    ...overrides,
  })
}

function runForm(connectionId: string): FormData {
  return form({
    connectionId,
    scoringMode: 'keyword',
    cases: JSON.stringify([
      { title: '问候', prompt: '请打招呼', rubric: '', expectedKeywords: ['你好'] },
      { title: '加法', prompt: '1 + 1？', rubric: '', expectedKeywords: ['2', '二'] },
    ]),
  })
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function login(user: CommunityUserView) {
  state.currentUser = user
  state.cookies.set(COMMUNITY_SESSION_COOKIE, `session-${user.id}`)
}

function loginAdmin() {
  state.cookies.set(SESSION_COOKIE, signSession(state.sessionSecret))
}

describe('AI 评测 Agent Server Actions', () => {
  let db: ReturnType<typeof freshDb>

  beforeEach(() => {
    db = freshDb()
    state.db = db
    state.dbCalls = 0
    state.currentUser = null
    state.cookies.clear()
    state.revalidatePath.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未登录时所有入口均拒绝且不访问数据库', async () => {
    const created = await createConnectionAction(INITIAL_AGENT_FORM_STATE, connectionForm())
    const deleted = await deleteConnectionAction({ connectionId: 'conn-1' })
    const tested = await testConnectionAction({ connectionId: 'conn-1' })
    const ran = await runHarnessAction(INITIAL_AGENT_FORM_STATE, runForm('conn-1'))
    const runDeleted = await deleteRunAction({ runId: 'run-1' })

    expect(created).toEqual({ status: 'error', message: LOGIN_ERROR })
    expect(deleted).toEqual({ ok: false, message: LOGIN_ERROR })
    expect(tested).toEqual({ ok: false, message: LOGIN_ERROR })
    expect(ran).toEqual({ status: 'error', message: LOGIN_ERROR })
    expect(runDeleted).toEqual({ ok: false, message: LOGIN_ERROR })
    expect(state.dbCalls).toBe(0)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('创建个人连接成功仅存密文，返回值不含密钥明文或密文', async () => {
    login(ALICE)
    const result = await createConnectionAction(INITIAL_AGENT_FORM_STATE, connectionForm())

    expect(result.status).toBe('success')
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain(API_KEY)
    expect(serialized).not.toContain('v1:')
    expect(state.revalidatePath).toHaveBeenCalledWith('/agent')

    const rows = db.select().from(schema.agentModelConnections).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]?.ownerUserId).toBe(ALICE.id)
    expect(rows[0]?.apiKeyCipher).toMatch(/^v1:/)
    expect(rows[0]?.apiKeyCipher).not.toContain(API_KEY)
    expect(decryptApiKey(rows[0]!.apiKeyCipher)).toBe(API_KEY)
    expect(rows[0]?.apiKeyMask).toBe('****9876')
  })

  it('连接校验失败返回 fieldErrors 且不写库', async () => {
    login(ALICE)
    const result = await createConnectionAction(
      INITIAL_AGENT_FORM_STATE,
      connectionForm({ name: '', providerType: 'unknown' }),
    )
    expect(result.status).toBe('error')
    expect(result.fieldErrors).toMatchObject({ name: expect.any(String), providerType: expect.any(String) })
    expect(db.select().from(schema.agentModelConnections).all()).toHaveLength(0)
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('普通用户勾选共享仍创建个人连接，管理员会话可创建平台共享连接', async () => {
    login(ALICE)
    const personal = await createConnectionAction(
      INITIAL_AGENT_FORM_STATE,
      connectionForm({ name: '普通共享尝试', shared: 'true' }),
    )
    expect(personal.status).toBe('success')
    const personalRow = db.select().from(schema.agentModelConnections).get()
    expect(personalRow?.ownerUserId).toBe(ALICE.id)

    loginAdmin()
    const shared = await createConnectionAction(
      INITIAL_AGENT_FORM_STATE,
      connectionForm({ name: '平台共享连接', shared: 'true' }),
    )
    expect(shared.status).toBe('success')
    const rows = db.select().from(schema.agentModelConnections).all()
    expect(rows).toHaveLength(2)
    expect(rows[1]?.ownerUserId).toBeNull()
    expect(rows[1]?.name).toBe('平台共享连接')
    expect(JSON.stringify(shared)).not.toContain(API_KEY)
    expect(JSON.stringify(shared)).not.toContain('v1:')
  })

  it('他人连接与共享连接均不可由非所有者删除或测试', async () => {
    const bobConn = createConnection(db, {
      userId: BOB.id,
      name: '鲍勃私有连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const sharedConn = createConnection(db, {
      userId: ALICE.id,
      ownerUserId: null,
      name: '平台共享连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const fetchSpy = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchSpy)
    login(ALICE)

    expect(await deleteConnectionAction({ connectionId: bobConn.id })).toMatchObject({ ok: false })
    expect(await testConnectionAction({ connectionId: bobConn.id })).toMatchObject({ ok: false })
    expect(await deleteConnectionAction({ connectionId: sharedConn.id })).toMatchObject({ ok: false })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(db.select().from(schema.agentModelConnections).all()).toHaveLength(2)
    const bobRow = db.select().from(schema.agentModelConnections).where(
      eq(schema.agentModelConnections.id, bobConn.id),
    ).get()
    expect(bobRow?.lastCheckedAt).toBeNull()
    expect(bobRow?.status).toBe('active')
    expect(state.revalidatePath).not.toHaveBeenCalled()
  })

  it('连通性测试成功更新状态并返回耗时毫秒', async () => {
    const conn = createConnection(db, {
      userId: ALICE.id,
      name: '我的连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const fetchSpy = vi.fn<typeof fetch>(async () => jsonResponse({
      choices: [{ message: { content: 'OK' } }],
      usage: { prompt_tokens: 3, completion_tokens: 1 },
    }))
    vi.stubGlobal('fetch', fetchSpy)
    login(ALICE)

    const result = await testConnectionAction({ connectionId: conn.id })
    expect(result.ok).toBe(true)
    expect(result.message).toMatch(/\d+\s*ms/)
    expect(result.message).not.toContain(API_KEY)
    expect(JSON.stringify(result)).not.toContain('v1:')
    const [url, init] = fetchSpy.mock.calls[0] ?? []
    expect(url).toBe(`${BASE_URL}/chat/completions`)
    expect(init?.headers).toMatchObject({ Authorization: `Bearer ${API_KEY}` })
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'doubao-pro-32k',
      messages: [{ role: 'user', content: '请回复 OK' }],
    })

    const row = db.select().from(schema.agentModelConnections).get()
    expect(row).toMatchObject({ status: 'active', lastError: null })
    expect(row?.lastCheckedAt).toBeTypeOf('number')
    expect(state.revalidatePath).toHaveBeenCalledWith('/agent')
  })

  it('连通性测试失败记录脱敏错误且不含密钥明文或密文', async () => {
    const conn = createConnection(db, {
      userId: ALICE.id,
      name: '失败连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => jsonResponse({
      error: `invalid key ${API_KEY}`,
    }, 401)))
    login(ALICE)

    const result = await testConnectionAction({ connectionId: conn.id })
    expect(result.ok).toBe(false)
    expect(result.message).not.toContain(API_KEY)
    expect(result.message).not.toContain('v1:')

    const row = db.select().from(schema.agentModelConnections).get()
    expect(row?.status).toBe('error')
    expect(row?.lastError).toBeTruthy()
    expect(row?.lastError).not.toContain(API_KEY)
    expect(row?.lastError).not.toContain('v1:')
    expect(row?.lastCheckedAt).toBeTypeOf('number')
  })

  it('运行评测写入运行与明细，汇总正确且返回不含密钥', async () => {
    const conn = createConnection(db, {
      userId: ALICE.id,
      name: '评测连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const fetchSpy = vi.fn<typeof fetch>(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { messages: Array<{ content: string }> }
      const prompt = body.messages[body.messages.length - 1]?.content ?? ''
      const content = prompt.includes('打招呼') ? '你好，欢迎使用' : '结果是 2'
      return jsonResponse({
        choices: [{ message: { content } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      })
    })
    vi.stubGlobal('fetch', fetchSpy)
    login(ALICE)

    const result = await runHarnessAction(INITIAL_AGENT_FORM_STATE, runForm(conn.id))
    expect(result.status).toBe('success')
    expect(result.result).toMatchObject({
      status: 'completed',
      total: 2,
      completed: 2,
      failed: 0,
      passRate: 50,
      averageScore: 75,
      totalTokens: 30,
    })
    const runId = (result.result as { runId?: string }).runId
    expect(runId).toBeTypeOf('string')
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain(API_KEY)
    expect(serialized).not.toContain('v1:')
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(state.revalidatePath).toHaveBeenCalledWith('/agent')

    const runs = db.select().from(schema.agentEvalRuns).all()
    const items = db.select().from(schema.agentEvalRunItems).all()
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({
      id: runId,
      userId: ALICE.id,
      connectionId: conn.id,
      connectionName: '评测连接',
      scoringMode: 'keyword',
      status: 'completed',
      total: 2,
      completed: 2,
      failed: 0,
      passRate: 50,
      averageScore: 75,
    })
    expect(items).toHaveLength(2)
    expect(items.map((item) => item.caseIndex)).toEqual([0, 1])
    expect(items.map((item) => item.passed)).toEqual([1, 0])
  })

  it('运行评测拒绝不可读连接与非法用例 JSON', async () => {
    const bobConn = createConnection(db, {
      userId: BOB.id,
      name: '鲍勃私有连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const aliceConn = createConnection(db, {
      userId: ALICE.id,
      name: '我的连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const fetchSpy = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchSpy)
    login(ALICE)

    const forbidden = await runHarnessAction(INITIAL_AGENT_FORM_STATE, runForm(bobConn.id))
    expect(forbidden.status).toBe('error')
    const invalidJson = await runHarnessAction(INITIAL_AGENT_FORM_STATE, form({
      connectionId: aliceConn.id,
      scoringMode: 'keyword',
      cases: '{not-json',
    }))
    expect(invalidJson.status).toBe('error')
    expect(invalidJson.fieldErrors?.cases).toBeTruthy()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(0)
  })

  it('仅本人运行可删除，删除本人连接与运行均刷新 /agent', async () => {
    const conn = createConnection(db, {
      userId: ALICE.id,
      name: '我的连接',
      providerType: 'volcengine',
      baseUrl: BASE_URL,
      modelId: 'doubao-pro-32k',
      apiKey: API_KEY,
    })
    const aliceRun = createRunWithItems(db, {
      userId: ALICE.id,
      connectionId: conn.id,
      connectionName: conn.name,
      scoringMode: 'keyword',
      result: {
        status: 'completed',
        total: 0,
        completed: 0,
        failed: 0,
        passRate: 0,
        averageScore: 0,
        totalDurationMs: 0,
        totalTokens: 0,
        items: [],
      },
    })
    const bobRun = createRunWithItems(db, {
      userId: BOB.id,
      connectionId: conn.id,
      connectionName: conn.name,
      scoringMode: 'keyword',
      result: {
        status: 'completed',
        total: 0,
        completed: 0,
        failed: 0,
        passRate: 0,
        averageScore: 0,
        totalDurationMs: 0,
        totalTokens: 0,
        items: [],
      },
    })
    login(ALICE)

    expect(await deleteRunAction({ runId: bobRun })).toMatchObject({ ok: false })
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(2)
    expect(await deleteRunAction({ runId: aliceRun })).toMatchObject({ ok: true })
    expect(state.revalidatePath).toHaveBeenCalledWith('/agent')
    expect(await deleteConnectionAction({ connectionId: conn.id })).toMatchObject({ ok: true })
    expect(db.select().from(schema.agentEvalRuns).all()).toHaveLength(1)
    expect(db.select().from(schema.agentModelConnections).all()).toHaveLength(0)
  })
})
