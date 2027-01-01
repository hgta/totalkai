import type { Metadata } from 'next'
import { isNull } from 'drizzle-orm'
import { AgentConsole } from '@/components/agent/agent-console'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import {
  getRunWithItemsForUser,
  listConnectionsForUser,
  listRunsForUser,
  type AgentRunItemView,
} from '@/lib/agent/queries'
import { SharedModelForm, type SharedModelView } from './shared-model-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '全站 Agent 模型与运行底座',
  description: '配置全站共享模型连接，管理个人连接并回看 Harness 运行历史。',
}

export default async function AdminAgentPage() {
  const user = await getCurrentUser()
  if (!user) {
    return <p className="text-body-sm text-ink-secondary">请先登录管理员账号。</p>
  }
  const db = getDb()
  const sharedRow = db.select({
    name: agentModelConnections.name,
    providerType: agentModelConnections.providerType,
    baseUrl: agentModelConnections.baseUrl,
    modelId: agentModelConnections.modelId,
    apiKeyMask: agentModelConnections.apiKeyMask,
    status: agentModelConnections.status,
    lastError: agentModelConnections.lastError,
  }).from(agentModelConnections)
    .where(isNull(agentModelConnections.ownerUserId))
    .get()
  const shared: SharedModelView | null = sharedRow ?? null
  const connections = listConnectionsForUser(db, user.id)
  const runs = listRunsForUser(db, user.id, 20)
  const runItemsByRunId: Record<string, AgentRunItemView[]> = {}
  for (const run of runs) {
    const detail = getRunWithItemsForUser(db, user.id, run.id)
    if (detail) {
      runItemsByRunId[run.id] = detail.items
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-display font-semibold text-ink-primary">全站共享模型</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          一次配置即供全站 Agent 调用；下方保留既有连接与 Harness 运行历史。
        </p>
      </header>
      <SharedModelForm shared={shared} />
      <AgentConsole
        connections={connections}
        runs={runs}
        runItemsByRunId={runItemsByRunId}
        isAdmin
      />
    </div>
  )
}
