import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AgentConsole } from '@/components/agent/agent-console'
import {
  getRunWithItemsForUser,
  listConnectionsForUser,
  listRunsForUser,
  type AgentRunItemView,
} from '@/lib/agent/queries'
import { SESSION_COOKIE, verifyAdminAction } from '@/lib/admin-session'
import { getCurrentUser } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'AI 评测 Agent',
  description: '配置火山引擎方舟或自定义 OpenAI 兼容模型，在自建 Harness 中执行评测并回看独立运行记录。',
}

export default async function AgentPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  const db = getDb()
  const connections = listConnectionsForUser(db, user.id)
  const runs = listRunsForUser(db, user.id, 20)
  const runItemsByRunId: Record<string, AgentRunItemView[]> = {}
  for (const run of runs) {
    const detail = getRunWithItemsForUser(db, user.id, run.id)
    if (detail) {
      runItemsByRunId[run.id] = detail.items
    }
  }

  const token = (await cookies()).get(SESSION_COOKIE)?.value
  const isAdmin = verifyAdminAction(token, getEnv().SESSION_SECRET)

  return (
    <AgentConsole
      connections={connections}
      runs={runs}
      runItemsByRunId={runItemsByRunId}
      isAdmin={isAdmin}
    />
  )
}
