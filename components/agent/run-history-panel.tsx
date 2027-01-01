// components/agent/run-history-panel.tsx
'use client'

import { useState, useTransition } from 'react'
import { deleteRunAction } from '@/app/agent/actions'
import type { AgentRunItemView, AgentRunView } from '@/lib/agent/queries'
import { formatRunDateTime, scoringModeLabel, type RunSummary } from './presets'
import { RunDetailCard } from './run-detail-card'

export function RunHistoryPanel({
  runs,
  runItemsByRunId,
}: {
  runs: AgentRunView[]
  runItemsByRunId: Record<string, AgentRunItemView[]>
}) {
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleDelete = (runId: string) => {
    startTransition(async () => {
      const result = await deleteRunAction({ runId })
      setFeedback({ ok: result.ok, message: result.message })
      if (result.ok && expandedRunId === runId) {
        setExpandedRunId(null)
      }
    })
  }

  return (
    <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-display font-semibold text-ink-primary">运行历史</h2>
          <p className="mt-2 text-body-sm text-ink-secondary">
            仅展示本人运行记录，点击展开明细可回看输出、分数与错误原因。
          </p>
        </div>
        <span className="rounded-pill bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
          最近 {runs.length} 次
        </span>
      </div>

      {feedback ? (
        <div
          role="alert"
          className={`mt-4 rounded-card border px-4 py-3 text-body-sm ${
            feedback.ok
              ? 'border-brand-teal bg-surface-subtle text-brand-teal'
              : 'border-brand-coral bg-surface-subtle text-brand-coral'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {runs.length === 0 ? (
        <p className="mt-4 rounded-card border border-surface-border bg-surface-subtle p-4 text-body-sm text-ink-secondary">
          还没有评测运行记录，先在上方执行一轮评测吧。
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {runs.map((run) => {
            const expanded = expandedRunId === run.id
            const items = runItemsByRunId[run.id] ?? []
            const summary: RunSummary = {
              runId: run.id,
              passRate: run.passRate,
              averageScore: run.averageScore,
              totalDurationMs: run.totalDurationMs,
              totalTokens: run.totalTokens,
              items,
            }
            return (
              <li key={run.id} className="rounded-card border border-surface-border bg-surface-subtle p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-ink-primary">
                      {formatRunDateTime(run.createdAt)} · {run.connectionName}
                    </p>
                    <p className="text-body-sm text-ink-secondary">
                      {scoringModeLabel(run.scoringMode)} · 通过率 {run.passRate}% · 平均分 {run.averageScore} · 耗时 {run.totalDurationMs} ms · Token {run.totalTokens}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setExpandedRunId(expanded ? null : run.id)}
                      className="min-h-11 rounded-card border border-brand-indigo px-4 text-sm font-medium text-brand-indigo hover:bg-surface-card focus-ring disabled:opacity-60"
                    >
                      {expanded ? '收起明细' : '展开明细'}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(run.id)}
                      className="min-h-11 rounded-card border border-brand-coral px-4 text-sm font-medium text-brand-coral hover:bg-surface-card focus-ring disabled:opacity-60"
                    >
                      删除
                    </button>
                  </div>
                </div>
                {expanded ? (
                  <RunDetailCard summary={summary} items={items} title="运行明细" />
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
