// lib/agent/queries.ts
import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, isNull, or, type SQL } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import {
  agentEvalRunItems,
  agentEvalRuns,
  agentModelConnections,
  type AgentEvalRunItemRow,
  type AgentEvalRunRow,
  type AgentModelConnectionRow,
} from '../db/schema'
import { encryptApiKey, maskApiKey } from './crypto'
import type { HarnessResult } from './harness'

/** 连接视图：仅暴露掩码，不返回密文与完整密钥。 */
export interface AgentConnectionView {
  id: string
  name: string
  providerType: 'volcengine' | 'openai-compatible'
  baseUrl: string
  modelId: string
  apiKeyMask: string
  status: 'active' | 'error'
  isShared: boolean
  lastCheckedAt: number | null
  lastError: string | null
  createdAt: number
  updatedAt: number
}

export interface AgentRunView {
  id: string
  userId: string
  connectionId: string
  connectionName: string
  scoringMode: 'keyword' | 'llm-judge'
  status: 'completed' | 'failed'
  total: number
  completed: number
  failed: number
  passRate: number
  averageScore: number
  totalDurationMs: number
  totalTokens: number
  createdAt: number
}

export interface AgentRunItemView {
  id: string
  runId: string
  caseIndex: number
  title: string
  prompt: string
  modelOutput: string
  score: number | null
  passed: boolean
  reason: string | null
  error: string | null
  durationMs: number
  promptTokens: number
  completionTokens: number
}

export interface CreateConnectionInput {
  userId: string
  name: string
  providerType: 'volcengine' | 'openai-compatible'
  baseUrl: string
  modelId: string
  apiKey: string
  ownerUserId?: string | null
}

export interface CreateRunWithItemsInput {
  userId: string
  connectionId: string
  connectionName: string
  scoringMode: 'keyword' | 'llm-judge'
  result: HarnessResult
}

function toConnectionView(row: AgentModelConnectionRow): AgentConnectionView {
  return {
    id: row.id,
    name: row.name,
    providerType: row.providerType,
    baseUrl: row.baseUrl,
    modelId: row.modelId,
    apiKeyMask: row.apiKeyMask,
    status: row.status,
    isShared: row.ownerUserId === null,
    lastCheckedAt: row.lastCheckedAt,
    lastError: row.lastError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toRunView(row: AgentEvalRunRow): AgentRunView {
  return {
    id: row.id,
    userId: row.userId,
    connectionId: row.connectionId,
    connectionName: row.connectionName,
    scoringMode: row.scoringMode,
    status: row.status,
    total: row.total,
    completed: row.completed,
    failed: row.failed,
    passRate: row.passRate,
    averageScore: row.averageScore,
    totalDurationMs: row.totalDurationMs,
    totalTokens: row.totalTokens,
    createdAt: row.createdAt,
  }
}

function toRunItemView(row: AgentEvalRunItemRow): AgentRunItemView {
  return {
    id: row.id,
    runId: row.runId,
    caseIndex: row.caseIndex,
    title: row.title,
    prompt: row.prompt,
    modelOutput: row.modelOutput,
    score: row.score,
    passed: row.passed === 1,
    reason: row.reason,
    error: row.error,
    durationMs: row.durationMs,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
  }
}

/** 可读连接范围：本人私有连接或平台共享连接。 */
function readableCondition(userId: string): SQL {
  const condition = or(
    eq(agentModelConnections.ownerUserId, userId),
    isNull(agentModelConnections.ownerUserId),
  )
  if (!condition) {
    throw new Error('构造连接归属条件失败')
  }
  return condition
}

export function listConnectionsForUser(db: AppDb, userId: string): AgentConnectionView[] {
  return db.select().from(agentModelConnections)
    .where(readableCondition(userId))
    .orderBy(desc(agentModelConnections.createdAt))
    .all()
    .map(toConnectionView)
}

export function getReadableConnectionForUser(
  db: AppDb,
  userId: string,
  id: string,
): AgentConnectionView | null {
  const row = db.select().from(agentModelConnections)
    .where(and(eq(agentModelConnections.id, id), readableCondition(userId)))
    .get()
  return row ? toConnectionView(row) : null
}

/** 仅返回本人所有的原始行，供服务端解密与改密使用。 */
export function getOwnedConnectionRow(
  db: AppDb,
  userId: string,
  id: string,
): AgentModelConnectionRow | null {
  return db.select().from(agentModelConnections)
    .where(and(eq(agentModelConnections.id, id), eq(agentModelConnections.ownerUserId, userId)))
    .get() ?? null
}

export function createConnection(db: AppDb, input: CreateConnectionInput): AgentConnectionView {
  const ownerUserId = input.ownerUserId === undefined
    ? input.userId
    : (input.ownerUserId?.trim() ? input.ownerUserId.trim() : null)
  const now = Date.now()
  const row: AgentModelConnectionRow = {
    id: randomUUID(),
    ownerUserId,
    name: input.name,
    providerType: input.providerType,
    baseUrl: input.baseUrl,
    modelId: input.modelId,
    apiKeyCipher: encryptApiKey(input.apiKey),
    apiKeyMask: maskApiKey(input.apiKey),
    status: 'active',
    lastCheckedAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(agentModelConnections).values(row).run()
  return toConnectionView(row)
}

export function deleteOwnedConnection(db: AppDb, userId: string, id: string): boolean {
  return db.delete(agentModelConnections)
    .where(and(eq(agentModelConnections.id, id), eq(agentModelConnections.ownerUserId, userId)))
    .run().changes > 0
}

/** 删除平台共享连接（仅管理员会话调用）。 */
export function deleteSharedConnection(db: AppDb, id: string): boolean {
  return db.delete(agentModelConnections)
    .where(and(eq(agentModelConnections.id, id), isNull(agentModelConnections.ownerUserId)))
    .run().changes > 0
}

/** 管理员更新平台共享连接的检测状态。 */
export function updateSharedConnectionCheck(
  db: AppDb,
  id: string,
  status: 'active' | 'error',
  lastError: string | null,
): boolean {
  const now = Date.now()
  return db.update(agentModelConnections)
    .set({ status, lastError, lastCheckedAt: now, updatedAt: now })
    .where(and(eq(agentModelConnections.id, id), isNull(agentModelConnections.ownerUserId)))
    .run().changes > 0
}

/** 仅本人连接可写状态；平台共享连接对所有普通用户只读。 */
export function updateConnectionCheck(
  db: AppDb,
  userId: string,
  id: string,
  status: 'active' | 'error',
  lastError: string | null,
): boolean {
  const now = Date.now()
  return db.update(agentModelConnections)
    .set({ status, lastError, lastCheckedAt: now, updatedAt: now })
    .where(and(eq(agentModelConnections.id, id), eq(agentModelConnections.ownerUserId, userId)))
    .run().changes > 0
}

export function createRunWithItems(db: AppDb, input: CreateRunWithItemsInput): string {
  const runId = randomUUID()
  const createdAt = Date.now()
  const { result } = input
  db.transaction((tx) => {
    tx.insert(agentEvalRuns).values({
      id: runId,
      userId: input.userId,
      connectionId: input.connectionId,
      connectionName: input.connectionName,
      scoringMode: input.scoringMode,
      status: result.status,
      total: result.total,
      completed: result.completed,
      failed: result.failed,
      passRate: result.passRate,
      averageScore: result.averageScore,
      totalDurationMs: result.totalDurationMs,
      totalTokens: result.totalTokens,
      createdAt,
    }).run()
    if (result.items.length > 0) {
      tx.insert(agentEvalRunItems).values(result.items.map((item) => ({
        id: randomUUID(),
        runId,
        caseIndex: item.caseIndex,
        title: item.title,
        prompt: item.prompt,
        modelOutput: item.modelOutput ?? '',
        score: item.score,
        passed: item.passed ? 1 : 0,
        reason: item.reason,
        error: item.error,
        durationMs: item.durationMs,
        promptTokens: item.promptTokens,
        completionTokens: item.completionTokens,
      }))).run()
    }
  })
  return runId
}

export function listRunsForUser(db: AppDb, userId: string, limit?: number): AgentRunView[] {
  const query = db.select().from(agentEvalRuns)
    .where(eq(agentEvalRuns.userId, userId))
    .orderBy(desc(agentEvalRuns.createdAt))
  if (limit !== undefined && Number.isFinite(limit)) {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
    return query.limit(safeLimit).all().map(toRunView)
  }
  return query.all().map(toRunView)
}

export function getRunWithItemsForUser(
  db: AppDb,
  userId: string,
  runId: string,
): { run: AgentRunView; items: AgentRunItemView[] } | null {
  const run = db.select().from(agentEvalRuns)
    .where(and(eq(agentEvalRuns.id, runId), eq(agentEvalRuns.userId, userId)))
    .get()
  if (!run) {
    return null
  }
  const items = db.select().from(agentEvalRunItems)
    .where(eq(agentEvalRunItems.runId, runId))
    .orderBy(asc(agentEvalRunItems.caseIndex))
    .all()
    .map(toRunItemView)
  return { run: toRunView(run), items }
}

export function deleteRunForUser(db: AppDb, userId: string, runId: string): boolean {
  return db.delete(agentEvalRuns)
    .where(and(eq(agentEvalRuns.id, runId), eq(agentEvalRuns.userId, userId)))
    .run().changes > 0
}
