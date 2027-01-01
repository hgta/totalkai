// tests/lib/agent/queries.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decryptApiKey } from '@/lib/agent/crypto'
import type { HarnessResult } from '@/lib/agent/harness'
import {
  createConnection,
  createRunWithItems,
  deleteOwnedConnection,
  deleteRunForUser,
  getOwnedConnectionRow,
  getReadableConnectionForUser,
  getRunWithItemsForUser,
  listConnectionsForUser,
  listRunsForUser,
  updateConnectionCheck,
} from '@/lib/agent/queries'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'

vi.mock('@/lib/env', () => ({
  getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }),
}))

const ALICE = 'alice-id'
const BOB = 'bob-id'
const API_KEY = 'ark-sk-query-secret-5678'
const CIPHER_PREFIX = 'v1:'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureAgentHarnessTables(db)
  for (const user of [
    { id: ALICE, email: 'alice@example.com', username: 'alice_01' },
    { id: BOB, email: 'bob@example.com', username: 'bob_02' },
  ]) {
    db.insert(schema.communityUsers).values({
      ...user,
      nickname: user.username,
      passwordHash: 'scrypt$aa$bb',
      avatarSeed: user.id,
      createdAt: 100,
      updatedAt: 100,
    }).run()
  }
  return db
}

type TestDb = ReturnType<typeof freshDb>

function connectionInput(userId: string, name: string, overrides: Partial<{
  ownerUserId: string | null
  apiKey: string
  baseUrl: string
}> = {}) {
  return {
    userId,
    name,
    providerType: 'volcengine' as const,
    baseUrl: overrides.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
    modelId: 'doubao-pro-32k',
    apiKey: overrides.apiKey ?? API_KEY,
    ownerUserId: overrides.ownerUserId,
  }
}

function harnessResult(): HarnessResult {
  return {
    status: 'completed',
    total: 2,
    completed: 1,
    failed: 1,
    passRate: 50,
    averageScore: 85,
    totalDurationMs: 120,
    totalTokens: 45,
    items: [
      {
        caseIndex: 0,
        title: '通过用例',
        prompt: '请介绍自己',
        modelOutput: '你好，我是助手',
        score: 85,
        passed: true,
        reason: '命中 2/2 个关键词',
        error: null,
        durationMs: 40,
        promptTokens: 20,
        completionTokens: 10,
      },
      {
        caseIndex: 1,
        title: '失败用例',
        prompt: '请说明天气',
        modelOutput: null,
        score: null,
        passed: false,
        reason: null,
        error: '模型服务返回错误（HTTP 401）',
        durationMs: 80,
        promptTokens: 15,
        completionTokens: 0,
      },
    ],
  }
}

describe('Agent 连接查询与归属隔离', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-30T10:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('创建连接时加密密钥、仅返回掩码视图，原始行可解密', () => {
    const db = freshDb()
    const view = createConnection(db, connectionInput(ALICE, '我的火山方舟'))

    expect(view).toMatchObject({
      name: '我的火山方舟',
      providerType: 'volcengine',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
      modelId: 'doubao-pro-32k',
      apiKeyMask: '****5678',
      status: 'active',
      isShared: false,
      lastCheckedAt: null,
      lastError: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    expect(view.id).toBeTruthy()
    expect(Object.keys(view)).not.toContain('apiKeyCipher')
    expect(JSON.stringify(view)).not.toContain(API_KEY)
    expect(JSON.stringify(view)).not.toContain(CIPHER_PREFIX)

    const row = getOwnedConnectionRow(db, ALICE, view.id)
    expect(row?.apiKeyCipher).toMatch(/^v1:[0-9a-f]+:[0-9a-f]+:[0-9a-f]+$/)
    expect(row?.apiKeyCipher).not.toContain(API_KEY)
    expect(decryptApiKey(row?.apiKeyCipher ?? '')).toBe(API_KEY)
  })

  it('列表与可读查询包含本人及平台共享连接，按创建时间倒序且不泄露密文', () => {
    const db = freshDb()
    createConnection(db, connectionInput(ALICE, '较早连接'))
    vi.advanceTimersByTime(1000)
    const shared = createConnection(db, connectionInput(ALICE, '平台共享', { ownerUserId: null }))
    vi.advanceTimersByTime(1000)
    const later = createConnection(db, connectionInput(ALICE, '较新连接'))
    vi.advanceTimersByTime(1000)
    createConnection(db, connectionInput(BOB, 'Bob 私有'))

    expect(shared.isShared).toBe(true)
    const aliceViews = listConnectionsForUser(db, ALICE)
    expect(aliceViews.map((v) => v.name)).toEqual(['较新连接', '平台共享', '较早连接'])
    expect(aliceViews.map((v) => v.isShared)).toEqual([false, true, false])

    const bobViews = listConnectionsForUser(db, BOB)
    expect(bobViews.map((v) => v.name)).toEqual(['Bob 私有', '平台共享'])

    expect(getReadableConnectionForUser(db, ALICE, later.id)?.name).toBe('较新连接')
    expect(getReadableConnectionForUser(db, BOB, later.id)).toBeNull()
    expect(getReadableConnectionForUser(db, BOB, shared.id)?.isShared).toBe(true)
    expect(getReadableConnectionForUser(db, ALICE, 'not-exist')).toBeNull()
    for (const view of [...aliceViews, ...bobViews]) {
      expect(JSON.stringify(view)).not.toContain(API_KEY)
      expect(JSON.stringify(view)).not.toContain(CIPHER_PREFIX)
    }
  })

  it('仅所有者可取得原始行与删除私有连接，共享连接只读', () => {
    const db = freshDb()
    const aliceOwn = createConnection(db, connectionInput(ALICE, 'Alice 私有'))
    const shared = createConnection(db, connectionInput(ALICE, '平台共享', { ownerUserId: null }))

    expect(getOwnedConnectionRow(db, ALICE, aliceOwn.id)?.apiKeyCipher).toContain(CIPHER_PREFIX)
    expect(getOwnedConnectionRow(db, BOB, aliceOwn.id)).toBeNull()
    expect(getOwnedConnectionRow(db, ALICE, shared.id)).toBeNull()
    expect(deleteOwnedConnection(db, BOB, aliceOwn.id)).toBe(false)
    expect(deleteOwnedConnection(db, ALICE, shared.id)).toBe(false)
    expect(deleteOwnedConnection(db, ALICE, aliceOwn.id)).toBe(true)
    expect(deleteOwnedConnection(db, ALICE, aliceOwn.id)).toBe(false)
    expect(getReadableConnectionForUser(db, ALICE, aliceOwn.id)).toBeNull()
    expect(getReadableConnectionForUser(db, BOB, shared.id)).not.toBeNull()
  })

  it('连通性检查仅对可读连接更新状态、检查时间与错误', () => {
    const db = freshDb()
    const aliceOwn = createConnection(db, connectionInput(ALICE, 'Alice 私有'))
    const shared = createConnection(db, connectionInput(ALICE, '平台共享', { ownerUserId: null }))
    vi.advanceTimersByTime(2000)

    expect(updateConnectionCheck(db, BOB, aliceOwn.id, 'error', '无权访问')).toBe(false)
    expect(getReadableConnectionForUser(db, ALICE, aliceOwn.id)?.lastCheckedAt).toBeNull()

    expect(updateConnectionCheck(db, ALICE, aliceOwn.id, 'active', null)).toBe(true)
    expect(getReadableConnectionForUser(db, ALICE, aliceOwn.id)).toMatchObject({
      status: 'active',
      lastCheckedAt: Date.now(),
      lastError: null,
    })

    vi.advanceTimersByTime(1000)
    expect(updateConnectionCheck(db, BOB, shared.id, 'error', 'HTTP 401')).toBe(true)
    expect(getReadableConnectionForUser(db, ALICE, shared.id)).toMatchObject({
      status: 'error',
      lastCheckedAt: Date.now(),
      lastError: 'HTTP 401',
    })
  })
})

describe('Agent 运行记录查询与明细隔离', () => {
  it('事务写入运行与明细，按创建时间倒序返回并支持 limit', () => {
    const db = freshDb()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-30T11:00:00.000Z'))
    const firstId = createRunWithItems(db, {
      userId: ALICE,
      connectionId: 'conn-1',
      connectionName: '火山方舟',
      scoringMode: 'keyword',
      result: harnessResult(),
    })
    vi.advanceTimersByTime(1000)
    const secondId = createRunWithItems(db, {
      userId: ALICE,
      connectionId: 'conn-1',
      connectionName: '火山方舟',
      scoringMode: 'llm-judge',
      result: { ...harnessResult(), total: 0, completed: 0, failed: 0, items: [] },
    })

    expect(firstId).toMatch(/^[0-9a-f-]{36}$/)
    expect(secondId).not.toBe(firstId)
    expect(listRunsForUser(db, ALICE).map((run) => run.id)).toEqual([secondId, firstId])
    expect(listRunsForUser(db, ALICE, 1).map((run) => run.id)).toEqual([secondId])
    expect(listRunsForUser(db, BOB)).toEqual([])

    const detail = getRunWithItemsForUser(db, ALICE, firstId)
    expect(detail?.run).toMatchObject({
      id: firstId,
      userId: ALICE,
      connectionId: 'conn-1',
      connectionName: '火山方舟',
      scoringMode: 'keyword',
      status: 'completed',
      total: 2,
      completed: 1,
      failed: 1,
      passRate: 50,
      averageScore: 85,
      totalDurationMs: 120,
      totalTokens: 45,
      createdAt: Date.now() - 1000,
    })
    expect(detail?.items).toHaveLength(2)
    expect(detail?.items[0]).toMatchObject({
      runId: firstId,
      caseIndex: 0,
      title: '通过用例',
      modelOutput: '你好，我是助手',
      score: 85,
      passed: true,
      reason: '命中 2/2 个关键词',
      error: null,
      durationMs: 40,
      promptTokens: 20,
      completionTokens: 10,
    })
    expect(detail?.items[1]).toMatchObject({
      caseIndex: 1,
      modelOutput: '',
      score: null,
      passed: false,
      reason: null,
      error: '模型服务返回错误（HTTP 401）',
      durationMs: 80,
      promptTokens: 15,
      completionTokens: 0,
    })
    vi.useRealTimers()
  })

  it('他人运行不可见且不可删除，删除本人运行级联删除明细', () => {
    const db = freshDb()
    const runId = createRunWithItems(db, {
      userId: ALICE,
      connectionId: 'conn-1',
      connectionName: '火山方舟',
      scoringMode: 'keyword',
      result: harnessResult(),
    })

    expect(getRunWithItemsForUser(db, BOB, runId)).toBeNull()
    expect(deleteRunForUser(db, BOB, runId)).toBe(false)
    expect(getRunWithItemsForUser(db, ALICE, runId)?.items).toHaveLength(2)

    expect(deleteRunForUser(db, ALICE, runId)).toBe(true)
    expect(deleteRunForUser(db, ALICE, runId)).toBe(false)
    expect(getRunWithItemsForUser(db, ALICE, runId)).toBeNull()
    expect(db.select().from(schema.agentEvalRunItems).all()).toHaveLength(0)
  })

  it('运行视图与明细不包含 API Key 或密文', () => {
    const db = freshDb()
    createConnection(db, connectionInput(ALICE, '私有连接'))
    const runId = createRunWithItems(db, {
      userId: ALICE,
      connectionId: 'conn-1',
      connectionName: '私有连接',
      scoringMode: 'keyword',
      result: harnessResult(),
    })

    const serialized = JSON.stringify([
      listConnectionsForUser(db, ALICE),
      listRunsForUser(db, ALICE),
      getRunWithItemsForUser(db, ALICE, runId),
    ])
    expect(serialized).not.toContain(API_KEY)
    expect(serialized).not.toContain(CIPHER_PREFIX)
  })
})
