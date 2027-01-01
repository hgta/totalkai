import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnection } from '@/lib/agent/queries'
import { SESSION_COOKIE, signSession } from '@/lib/admin-session'
import { COMMUNITY_SESSION_COOKIE, type CommunityUserView } from '@/lib/community-auth'

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  user: null as CommunityUserView | null,
  revalidatePath: vi.fn(),
  failCreate: false,
  chatCompletion: vi.fn(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('@/lib/agent/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/agent/queries')>()
  return {
    ...actual,
    createConnection: (...args: Parameters<typeof actual.createConnection>) => {
      if (state.failCreate) {
        throw new Error('API Key 加密失败')
      }
      return actual.createConnection(...args)
    },
  }
})
vi.mock('@/lib/agent/client', () => ({
  chatCompletion: (...args: Parameters<typeof import('@/lib/agent/client').chatCompletion>) =>
    state.chatCompletion(...args),
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.has(name)
      ? { name, value: state.cookies.get(name)! }
      : undefined,
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: state.revalidatePath }))
vi.mock('@/lib/community-auth', () => ({
  getCurrentUser: async () => state.user,
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }) }))
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useActionState: () => [{ status: 'idle' as const, message: '' }, () => {}, false] as const,
  }
})
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import AdminAgentPage from '@/app/admin/(protected)/agent/page'
import {
  saveSharedModelAction,
  testSharedModelAction,
  deleteSharedModelAction,
} from '@/app/admin/(protected)/agent/actions'
import { INITIAL_SHARED_AGENT_FORM_STATE } from '@/app/admin/(protected)/agent/form-state'

const API_KEY = 'ark-sk-admin-shared-secret-6789'
const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1,
}
const SECRET = 'test-session-secret-at-least-16'

function freshDb() {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: './drizzle' })
  ensureCommunityTables(db)
  ensureAgentHarnessTables(db)
  db.insert(schema.communityUsers).values({
    id: USER.id, email: 'alice@example.com', username: USER.username,
    nickname: USER.nickname, passwordHash: 'scrypt$aa$bb',
    avatarSeed: USER.avatarSeed, createdAt: 1, updatedAt: 1,
  }).run()
  createConnection(db, {
    userId: USER.id,
    ownerUserId: null,
    name: '全站共享火山订阅',
    providerType: 'volcengine',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    modelId: 'doubao-pro-32k',
    apiKey: API_KEY,
  })
  return db
}

function form(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    fd.set(key, value)
  }
  return fd
}

describe('/admin/agent 共享模型配置', () => {
  beforeEach(() => {
    state.failCreate = false
    state.db = freshDb()
    state.user = USER
    state.cookies = new Map([[SESSION_COOKIE, signSession(SECRET)]])
    state.revalidatePath.mockClear()
    state.chatCompletion.mockReset()
    state.failCreate = false
  })
  afterEach(() => vi.restoreAllMocks())

  it('渲染火山引擎预设、共享连接掩码与既有 Harness 控制台，绝不输出密钥或密文', async () => {
    const html = renderToStaticMarkup(await AdminAgentPage())
    expect(html).toContain('全站共享模型')
    expect(html).toContain('火山引擎方舟')
    expect(html).toContain('****6789')
    expect(html).toContain('doubao-pro-32k')
    expect(html).not.toContain(API_KEY)
    expect(html).not.toContain('v1:')
  })

  it('非管理员会话不能保存、测试或删除共享连接', async () => {
    state.cookies.delete(SESSION_COOKIE)
    const saved = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '新共享', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: API_KEY,
      }),
    )
    expect(saved.status).toBe('error')
    expect(saved.message).toContain('管理员')
    expect((await testSharedModelAction()).ok).toBe(false)
    expect((await deleteSharedModelAction()).ok).toBe(false)
    expect(state.db!.select().from(schema.agentModelConnections).all()).toHaveLength(1)
  })

  it('管理员保存替换唯一共享连接且响应只含掩码；非管理员不产生共享行', async () => {
    state.user = null
    state.cookies.delete(SESSION_COOKIE)
    const rejected = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '匿名尝试', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: API_KEY,
      }),
    )
    expect(rejected.status).toBe('error')
    expect(state.db!.select().from(schema.agentModelConnections).all()).toHaveLength(1)

    state.user = USER
    state.cookies.set(SESSION_COOKIE, signSession(SECRET))
    const saved = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '更新后的共享模型', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: 'ark-sk-new-shared-key-4321',
      }),
    )
    expect(saved.status).toBe('success')
    expect(JSON.stringify(saved)).not.toContain('ark-sk-new-shared-key-4321')
    expect(JSON.stringify(saved)).not.toContain('v1:')
    const rows = state.db!.select().from(schema.agentModelConnections).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]?.ownerUserId).toBeNull()
    expect(rows[0]?.apiKeyMask).toBe('****4321')
  })

  it('保存共享模型失败时不清空既有共享配置', async () => {
    state.failCreate = true
    const saved = await saveSharedModelAction(
      INITIAL_SHARED_AGENT_FORM_STATE,
      form({
        name: '失败的共享模型', providerType: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        modelId: 'doubao-pro-32k', apiKey: 'ark-sk-failing-key-0000',
      }),
    )
    expect(saved.status).toBe('error')
    expect(saved.message).toContain('加密失败')
    expect(JSON.stringify(saved)).not.toContain('ark-sk-failing-key-0000')
    const rows = state.db!.select().from(schema.agentModelConnections).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]?.apiKeyMask).toBe('****6789')
  })

  it('连通性测试成功时写入 active 状态且响应不含密钥', async () => {
    state.chatCompletion.mockResolvedValueOnce({
      content: 'OK', promptTokens: 1, completionTokens: 1, durationMs: 12,
    })
    const result = await testSharedModelAction()
    expect(result.ok).toBe(true)
    expect(result.message).toContain('连接正常')
    expect(result.message).not.toContain(API_KEY)
    expect(state.chatCompletion).toHaveBeenCalledWith(expect.objectContaining({ apiKey: API_KEY }))
    const row = state.db!.select().from(schema.agentModelConnections).get()
    expect(row?.status).toBe('active')
    expect(row?.lastError).toBeNull()
  })

  it('连通性测试失败与解密失败均写入脱敏的 lastError', async () => {
    const cipher = state.db!.select().from(schema.agentModelConnections).get()!.apiKeyCipher
    state.chatCompletion.mockRejectedValueOnce(
      new Error(`HTTP 401 Bearer ${API_KEY} ${cipher}`),
    )
    const failed = await testSharedModelAction()
    expect(failed.ok).toBe(false)
    expect(failed.message).not.toContain(API_KEY)
    expect(failed.message).not.toContain('v1:')
    expect(failed.message).toContain('凭据已隐藏')
    const row = state.db!.select().from(schema.agentModelConnections).get()
    expect(row?.status).toBe('error')
    expect(row?.lastError).not.toContain(API_KEY)
    expect(row?.lastError).not.toContain('v1:')

    state.db!.update(schema.agentModelConnections)
      .set({ apiKeyCipher: 'v1:broken-ciphertext' })
      .run()
    const decryptFailed = await testSharedModelAction()
    expect(decryptFailed.ok).toBe(false)
    expect(decryptFailed.message).not.toContain('v1:')
    expect(decryptFailed.message).not.toContain(API_KEY)
    expect(state.chatCompletion).toHaveBeenCalledTimes(1)
  })
})
