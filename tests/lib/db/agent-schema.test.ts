import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { describe, expect, expectTypeOf, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

function tableNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

function indexNames(db: ReturnType<typeof freshDb>): string[] {
  return (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as { name: string }[])
    .map((row) => row.name)
    .sort()
}

const user = {
  id: 'u1',
  email: 'alice@example.com',
  username: 'alice_01',
  nickname: '爱丽丝',
  passwordHash: 'scrypt$aa$bb',
  avatarSeed: 'u1',
  createdAt: 100,
  updatedAt: 100,
}

const connection = {
  id: 'conn1',
  ownerUserId: 'u1',
  name: '火山方舟',
  providerType: 'volcengine' as const,
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  modelId: 'doubao-seed',
  apiKeyCipher: 'aes-gcm:cipher',
  apiKeyMask: '****abcd',
  createdAt: 100,
  updatedAt: 100,
}

const run = {
  id: 'run1',
  userId: 'u1',
  connectionId: 'conn1',
  connectionName: '火山方舟',
  scoringMode: 'keyword' as const,
  status: 'completed' as const,
  total: 1,
  completed: 1,
  failed: 0,
  passRate: 100,
  averageScore: 85.5,
  totalDurationMs: 320,
  totalTokens: 42,
  createdAt: 100,
}

const item = {
  id: 'item1',
  runId: 'run1',
  caseIndex: 0,
  title: '首条用例',
  prompt: '请介绍自己',
  modelOutput: '你好',
  score: 85.5,
  passed: 1,
  reason: '关键词命中',
  durationMs: 320,
  promptTokens: 20,
  completionTokens: 22,
}

describe('Agent 评测 schema 与 0004 迁移', () => {
  it('Drizzle schema 定义三张表的列、索引、默认值与外键', () => {
    const connections = getTableConfig(schema.agentModelConnections)
    const runs = getTableConfig(schema.agentEvalRuns)
    const items = getTableConfig(schema.agentEvalRunItems)

    expect(connections.name).toBe('agent_model_connections')
    expect(connections.columns.map((c) => c.name)).toEqual([
      'id', 'owner_user_id', 'name', 'provider_type', 'base_url', 'model_id',
      'api_key_cipher', 'api_key_mask', 'status', 'last_checked_at', 'last_error',
      'created_at', 'updated_at',
    ])
    expect(connections.indexes.map((i) => i.config.name)).toEqual([
      'agent_model_connections_owner_created_idx',
    ])
    expect(connections.foreignKeys).toHaveLength(1)
    expect(connections.foreignKeys[0].reference().foreignTable).toBe(schema.communityUsers)
    expect(connections.foreignKeys[0].onDelete).toBe('cascade')
    expect(connections.columns.find((c) => c.name === 'status')?.default).toBe('active')
    for (const name of ['owner_user_id', 'last_checked_at', 'last_error']) {
      expect(connections.columns.find((c) => c.name === name)?.notNull).toBe(false)
    }
    expect(connections.columns.find((c) => c.name === 'created_at')?.notNull).toBe(true)

    expect(runs.name).toBe('agent_eval_runs')
    expect(runs.columns.map((c) => c.name)).toEqual([
      'id', 'user_id', 'connection_id', 'connection_name', 'scoring_mode', 'status',
      'total', 'completed', 'failed', 'pass_rate', 'average_score',
      'total_duration_ms', 'total_tokens', 'created_at',
    ])
    expect(runs.indexes.map((i) => i.config.name)).toEqual(['agent_eval_runs_user_created_idx'])
    expect(runs.foreignKeys).toHaveLength(1)
    expect(runs.foreignKeys[0].reference().foreignTable).toBe(schema.communityUsers)
    expect(runs.foreignKeys[0].onDelete).toBe('cascade')

    expect(items.name).toBe('agent_eval_run_items')
    expect(items.columns.map((c) => c.name)).toEqual([
      'id', 'run_id', 'case_index', 'title', 'prompt', 'model_output', 'score',
      'passed', 'reason', 'error', 'duration_ms', 'prompt_tokens', 'completion_tokens',
    ])
    expect(items.indexes.map((i) => i.config.name)).toEqual(['agent_eval_run_items_run_case_idx'])
    expect(items.foreignKeys).toHaveLength(1)
    expect(items.foreignKeys[0].reference().foreignTable).toBe(schema.agentEvalRuns)
    expect(items.foreignKeys[0].onDelete).toBe('cascade')
    expect(items.columns.find((c) => c.name === 'passed')?.default).toBe(0)
    for (const name of ['score', 'reason', 'error']) {
      expect(items.columns.find((c) => c.name === name)?.notNull).toBe(false)
    }
  })

  it('导出的 InferSelectModel 类型覆盖三张表关键字段', () => {
    expectTypeOf<schema.AgentModelConnectionRow>().toHaveProperty('apiKeyMask')
    expectTypeOf<schema.AgentModelConnectionRow>().toHaveProperty('ownerUserId')
    expectTypeOf<schema.AgentEvalRunRow>().toHaveProperty('passRate')
    expectTypeOf<schema.AgentEvalRunRow>().toHaveProperty('averageScore')
    expectTypeOf<schema.AgentEvalRunItemRow>().toHaveProperty('score')
    expectTypeOf<schema.AgentEvalRunItemRow>().toHaveProperty('runId')
  })

  it('journal 含 idx 4 条目且 0004 SQL 仅含三表及索引的建表语句', () => {
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
      entries: { idx: number; tag: string; breakpoints: boolean }[]
    }
    expect(journal.entries.map((entry) => entry.idx)).toEqual([0, 1, 2, 3, 4])
    expect(journal.entries[4]).toMatchObject({ tag: '0004_ai_eval_agent', breakpoints: true })
    expect(readFileSync('drizzle/meta/0004_snapshot.json', 'utf8')).toContain('agent_eval_run_items')

    const sql = readFileSync('drizzle/0004_ai_eval_agent.sql', 'utf8')
    for (const table of ['agent_model_connections', 'agent_eval_runs', 'agent_eval_run_items']) {
      expect(sql).toContain(`CREATE TABLE \`${table}\``)
    }
    for (const idx of [
      'agent_model_connections_owner_created_idx',
      'agent_eval_runs_user_created_idx',
      'agent_eval_run_items_run_case_idx',
    ]) {
      expect(sql).toContain(`CREATE INDEX \`${idx}\``)
    }
    expect(sql).toContain('--> statement-breakpoint')
    expect(sql).not.toMatch(/DROP\s+TABLE/i)
    expect(sql).not.toMatch(/IF\s+NOT\s+EXISTS/i)
    expect(sql).not.toMatch(/^\s*(INSERT|UPDATE|DELETE)\b/im)
  })

  it('0000–0004 顺序迁移后三表与索引齐全且可插入查询', () => {
    const db = freshDb()
    migrate(db, { migrationsFolder: './drizzle' })
    expect(tableNames(db)).toEqual(expect.arrayContaining([
      'agent_model_connections', 'agent_eval_runs', 'agent_eval_run_items',
    ]))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'agent_model_connections_owner_created_idx',
      'agent_eval_runs_user_created_idx',
      'agent_eval_run_items_run_case_idx',
    ]))

    db.insert(schema.communityUsers).values(user).run()
    db.insert(schema.agentModelConnections).values(connection).run()
    expect(db.select().from(schema.agentModelConnections).all()[0].status).toBe('active')

    db.insert(schema.agentEvalRuns).values(run).run()
    db.insert(schema.agentEvalRunItems).values({ ...item, score: null, reason: null }).run()
    expect(db.select().from(schema.agentEvalRunItems).all()[0]).toMatchObject({
      score: null, reason: null, passed: 1,
    })

    db.delete(schema.agentEvalRuns).run()
    expect(db.select().from(schema.agentEvalRunItems).all()).toHaveLength(0)
  })

  it('ensureAgentHarnessTables 在全新内存库连续两次调用幂等且表可插入查询', () => {
    const db = freshDb()
    ensureAgentHarnessTables(db)
    ensureAgentHarnessTables(db)
    expect(tableNames(db)).toEqual(expect.arrayContaining([
      'agent_model_connections', 'agent_eval_runs', 'agent_eval_run_items',
    ]))
    expect(indexNames(db)).toEqual(expect.arrayContaining([
      'agent_model_connections_owner_created_idx',
      'agent_eval_runs_user_created_idx',
      'agent_eval_run_items_run_case_idx',
    ]))

    // 三表守护本身不建 community_users；为验证外键下的插入查询，再补齐身份表。
    ensureCommunityTables(db)
    db.insert(schema.communityUsers).values(user).run()
    db.insert(schema.agentModelConnections).values({ ...connection, ownerUserId: null }).run()
    db.insert(schema.agentEvalRuns).values(run).run()
    db.insert(schema.agentEvalRunItems).values(item).run()
    expect(db.select().from(schema.agentModelConnections).all()[0].ownerUserId).toBeNull()
    expect(db.select().from(schema.agentEvalRuns).all()[0].connectionName).toBe('火山方舟')
    expect(db.select().from(schema.agentEvalRunItems).all()[0].score).toBe(85.5)
  })
})
