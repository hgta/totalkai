import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnection } from '@/lib/agent/queries'
import { COMMUNITY_SESSION_COOKIE, type CommunityUserView } from '@/lib/community-auth'
import { ensureAgentHarnessTables, ensureCommunityTables } from '@/lib/db/migrate'
import * as schema from '@/lib/db/schema'
import { resetRateLimit } from '@/lib/site-agent/rate-limit'

const state = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof import('@/lib/db/client').getDb> | undefined,
  user: null as CommunityUserView | null,
  headers: new Headers(),
}))

vi.mock('@/lib/db/client', () => ({ getDb: () => state.db }))
vi.mock('@/lib/community-auth', () => ({
  COMMUNITY_SESSION_COOKIE: 'totalk_community',
  getCurrentUser: async () => state.user,
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ SESSION_SECRET: 'test-session-secret-at-least-16' }) }))
vi.mock('next/headers', () => ({
  headers: async () => {
    const result = new Headers()
    for (const [key, value] of state.headers) {
      result.set(key, value)
    }
    return result
  },
}))

import { POST } from '@/app/api/site-agent/route'
import { askSiteAgentAction } from '@/app/api/site-agent/actions'

const API_KEY = 'ark-sk-shared-site-agent-9876'
const USER: CommunityUserView = {
  id: 'u1', username: 'alice_01', nickname: '爱丽丝',
  avatarSeed: 'u1', bio: '', createdAt: 1,
}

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
  db.insert(schema.contentItems).values({
    id: 'w1', type: 'wiki', slug: 'benchmark-contamination', title: '基准污染',
    status: 'published', createdAt: 1, updatedAt: 1, publishedAt: 1,
    summary: '训练数据泄漏导致分数虚高', tags: null,
  }).run()
  db.insert(schema.wikiEntries).values({
    contentId: 'w1', dimension: null, method: null, scenario: null,
    term: '基准污染', body: '正文',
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

function request(body: unknown, ip = '203.0.113.10', extraHeaders: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/site-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-real-ip': ip, ...extraHeaders },
    body: JSON.stringify(body),
  })
}

function stubModel(): ReturnType<typeof vi.fn<typeof fetch>> {
  const fetchSpy = vi.fn<typeof fetch>(async () => new Response(
    JSON.stringify({
      choices: [{
        message: {
          tool_calls: [{
            id: 'call_1',
            type: 'function',
            function: {
              name: 'search_knowledge',
              arguments: JSON.stringify({ query: '基准污染', limit: 5 }),
            },
          }],
        },
      }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  ))
  vi.stubGlobal('fetch', fetchSpy)
  return fetchSpy
}

describe('/api/site-agent 与 askSiteAgentAction', () => {
  beforeEach(() => {
    resetRateLimit()
    state.db = freshDb()
    state.user = null
    state.headers = new Headers([['x-real-ip', '203.0.113.20']])
    stubModel()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('匿名访客可对话并按共享模型规划，返回证据卡且响应仅含掩码不含密钥或密文', async () => {
    const fetchSpy = stubModel()
    const response = await POST(request({ message: '有哪些关于基准污染的知识条目' }))
    expect(response.status).toBe(200)
    const body = await response.json() as {
      reply: string
      evidence: Array<{ href: string }>
      followUps: string[]
      degraded: boolean
      modelConfigured: boolean
      modelApiKeyMask: string
    }
    expect(body.modelConfigured).toBe(true)
    expect(body.modelApiKeyMask).toBe('****9876')
    expect(body.evidence[0]?.href).toBe('/wiki/benchmark-contamination')
    expect(body.followUps.length).toBeGreaterThan(0)
    expect(body.degraded).toBe(false)
    expect(JSON.stringify(body)).not.toContain(API_KEY)
    expect(JSON.stringify(body)).not.toContain('v1:')
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(new Headers(fetchSpy.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe(`Bearer ${API_KEY}`)
  })

  it('同 IP 第 11 次请求返回 429 与 Retry-After', async () => {
    for (let i = 1; i <= 10; i++) {
      const ok = await POST(request({ message: '方法论' }, '198.51.100.7'))
      expect(ok.status).toBe(200)
    }
    const blocked = await POST(request({ message: '方法论' }, '198.51.100.7'))
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
    const body = await blocked.json() as { rateLimited: boolean; evidence: unknown[] }
    expect(body.rateLimited).toBe(true)
    expect(body.evidence).toEqual([])
  })

  it('非法请求返回 400，askSiteAgentAction 复用同一入口', async () => {
    const bad = await POST(request({ message: '   ' }, '198.51.100.8'))
    expect(bad.status).toBe(400)

    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response(
      JSON.stringify({ choices: [{ message: { content: '' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )))
    state.user = USER
    const direct = await askSiteAgentAction({
      message: '有哪些关于基准污染的知识条目',
      context: { type: 'wiki', slug: 'benchmark-contamination', title: '基准污染' },
    })
    expect(direct.evidence[0]?.href).toBe('/wiki/benchmark-contamination')
    expect(direct.modelApiKeyMask).toBe('****9876')
    expect(JSON.stringify(direct)).not.toContain(API_KEY)
    expect(state.headers.get(COMMUNITY_SESSION_COOKIE)).toBeNull()
  })

  it('下发签名的匿名会话 Cookie，更换伪造 IP 仍命中同一限流桶', async () => {
    const first = await POST(request({ message: '方法论' }, '198.51.100.20'))
    expect(first.status).toBe(200)
    const cookie = first.cookies.get('totalk_site_agent')
    expect(cookie?.value).toBeTruthy()
    const setCookie = first.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie.toLowerCase()).toContain('samesite=lax')

    for (let i = 1; i <= 10; i++) {
      const ok = await POST(request(
        { message: '方法论' },
        `198.51.100.${100 + i}`,
        { cookie: `totalk_site_agent=${cookie!.value}` },
      ))
      expect(ok.status).toBe(200)
    }
    const blocked = await POST(request(
      { message: '方法论' },
      '198.51.100.199',
      { cookie: `totalk_site_agent=${cookie!.value}` },
    ))
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
  })

  it('非法或伪造的请求头与无效 Cookie 均无法重置匿名桶', async () => {
    const forgedHeaders = { cookie: 'totalk_site_agent=abc.forged-signature', 'x-forwarded-for': 'forged' }
    for (const ip of [
      'not-an-ip', '999.999.999.999', '1.2.3.4.extra',
      'not-an-ip', '999.999.999.999', '1.2.3.4.extra',
      'not-an-ip', '999.999.999.999', '1.2.3.4.extra',
      'not-an-ip',
    ]) {
      const ok = await POST(request({ message: '方法论' }, ip, forgedHeaders))
      expect(ok.status).toBe(200)
    }
    const blocked = await POST(request({ message: '方法论' }, 'not-an-ip', forgedHeaders))
    expect(blocked.status).toBe(429)
  })

  it('丢弃 Cookie 并伪造 IP 仍受共享模型全局预算约束', async () => {
    for (let i = 1; i <= 60; i++) {
      const ok = await POST(request({ message: '方法论' }, `198.51.100.${i}`))
      expect(ok.status).toBe(200)
    }
    const blocked = await POST(request({ message: '方法论' }, '198.51.100.250'))
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
    const body = await blocked.json() as { rateLimited: boolean; reply: string }
    expect(body.rateLimited).toBe(true)
    expect(body.reply).toContain('请求过于频繁')
  })

  it('页面上下文加确定性模式返回本页证据卡，不被整句关键词清洗覆盖', async () => {
    state.db!.delete(schema.agentModelConnections).run()
    const fetchSpy = stubModel()
    const response = await POST(request({
      message: '请解读本页「基准污染」并给出可复核证据',
      context: { type: 'wiki', slug: 'benchmark-contamination', title: '基准污染' },
    }, '198.51.100.90'))
    expect(response.status).toBe(200)
    const body = await response.json() as {
      degraded: boolean
      evidence: Array<{ href: string }>
      reply: string
    }
    expect(body.degraded).toBe(true)
    expect(body.evidence[0]?.href).toBe('/wiki/benchmark-contamination')
    expect(body.reply).toContain('站内确定性模式')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
