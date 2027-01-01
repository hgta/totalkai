import { isNull } from 'drizzle-orm'
import { decryptApiKey, maskApiKey } from '@/lib/agent/crypto'
import { getCurrentUser, type CommunityUserView } from '@/lib/community-auth'
import { getDb, type AppDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import {
  checkRateLimit,
  checkSharedModelBudget,
  clientIpFromHeaders,
} from '@/lib/site-agent/rate-limit'
import { readSiteAgentSession } from '@/lib/site-agent/session'
import { runSiteAgent } from '@/lib/site-agent/runtime'
import type {
  SiteAgentModelConnection, SiteAgentPageContext, SiteAgentResponse,
} from '@/lib/site-agent/types'

export interface SiteAgentTurnDeps {
  db?: AppDb
  user?: CommunityUserView | null
  now?: number
}

export type SiteAgentTurnResult =
  | { ok: true; status: 200; body: SiteAgentResponse & { modelApiKeyMask: string | null } }
  | { ok: true; status: 429; body: SiteAgentResponse & { modelApiKeyMask: null; rateLimited: true }; retryAfterSeconds: number }
  | { ok: false; status: 400; body: { error: string } }

function readSharedModel(db: AppDb): SiteAgentModelConnection {
  try {
    const row = db.select().from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .orderBy(agentModelConnections.createdAt)
      .get()
    if (!row || row.status === 'error') {
      return { configured: false, baseUrl: '', apiKey: '', model: '' }
    }
    return {
      configured: true,
      baseUrl: row.baseUrl,
      apiKey: decryptApiKey(row.apiKeyCipher),
      model: row.modelId,
    }
  } catch {
    return { configured: false, baseUrl: '', apiKey: '', model: '' }
  }
}

function parseContext(raw: unknown): SiteAgentPageContext | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined
  }
  const candidate = raw as Record<string, unknown>
  const type = typeof candidate.type === 'string' ? candidate.type.trim().slice(0, 32) : ''
  if (!type) {
    return undefined
  }
  return {
    type,
    slug: typeof candidate.slug === 'string' ? candidate.slug.trim().slice(0, 120) : undefined,
    title: typeof candidate.title === 'string' ? candidate.title.trim().slice(0, 120) : undefined,
  }
}

function rateLimitKey(headers: Headers): string {
  const session = readSiteAgentSession(headers)
  return session ? `session:${session}` : `ip:${clientIpFromHeaders(headers)}`
}

function rateLimited(retryAfterSeconds: number): Extract<SiteAgentTurnResult, { status: 429 }> {
  return {
    ok: true,
    status: 429,
    retryAfterSeconds,
    body: {
      reply: '请求过于频繁，请稍后再试。',
      steps: [],
      evidence: [],
      followUps: [],
      degraded: true,
      modelConfigured: false,
      modelApiKeyMask: null,
      rateLimited: true,
    },
  }
}

export async function handleSiteAgentTurn(
  raw: unknown,
  headers: Headers,
  deps: SiteAgentTurnDeps = {},
): Promise<SiteAgentTurnResult> {
  const now = deps.now ?? Date.now()
  const rate = checkRateLimit(rateLimitKey(headers), now)
  if (!rate.allowed) {
    return rateLimited(rate.retryAfterSeconds)
  }
  const payload = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {}
  const message = typeof payload.message === 'string' ? payload.message.trim().slice(0, 800) : ''
  if (!message) {
    return { ok: false, status: 400, body: { error: '请输入任务描述' } }
  }
  const db = deps.db ?? getDb()
  const user = deps.user !== undefined ? deps.user : await getCurrentUser()
  const model = readSharedModel(db)
  // 共享模型出站调用再叠加与 IP/Cookie 无关的全局预算，防止丢弃 Cookie 与伪造 IP 放大付费调用。
  if (model.configured) {
    const budget = checkSharedModelBudget(now)
    if (!budget.allowed) {
      return rateLimited(budget.retryAfterSeconds)
    }
  }
  // 全站共享模型对所有访客生效；匿名仍受匿名会话/IP 限流与只读工具门禁约束。
  const response = await runSiteAgent(
    { message, context: parseContext(payload.context), user, model },
    { db, now: () => now },
  )
  return {
    ok: true,
    status: 200,
    body: {
      ...response,
      modelConfigured: model.configured,
      modelApiKeyMask: model.configured ? maskApiKey(model.apiKey) : null,
    },
  }
}
