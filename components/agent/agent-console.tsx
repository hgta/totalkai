// components/agent/agent-console.tsx
'use client'

import type { AgentConnectionView, AgentRunItemView, AgentRunView } from '@/lib/agent/queries'
import { AgentIdentityCard } from './agent-identity-card'
import { ConnectionPanel } from './connection-panel'
import { HarnessPanel } from './harness-panel'
import { RunHistoryPanel } from './run-history-panel'

export function AgentConsole({
  connections,
  runs,
  runItemsByRunId = {},
  isAdmin = false,
}: {
  connections: AgentConnectionView[]
  runs: AgentRunView[]
  runItemsByRunId?: Record<string, AgentRunItemView[]>
  isAdmin?: boolean
}) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <AgentIdentityCard
        connectionCount={connections.length}
        runCount={runs.length}
        latestAverageScore={runs[0]?.averageScore ?? 0}
      />
      <ConnectionPanel connections={connections} isAdmin={isAdmin} />
      <HarnessPanel
        connections={connections}
        runs={runs}
        runItemsByRunId={runItemsByRunId}
      />
      <RunHistoryPanel runs={runs} runItemsByRunId={runItemsByRunId} />
    </div>
  )
}
