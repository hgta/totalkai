import Link from 'next/link'
import type { AgentEvidence } from '@/lib/site-agent/types'

export function AgentEvidenceCard({ evidence }: { evidence: AgentEvidence }) {
  const metrics = evidence.metrics ? Object.entries(evidence.metrics) : []
  return (
    <li className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={evidence.href}
          className="inline-flex min-h-11 items-center text-base font-semibold text-brand-indigo hover:underline focus-ring"
        >
          {evidence.title}
        </Link>
        <span className="rounded-pill bg-surface-subtle px-2 py-1 text-xs text-ink-secondary">
          {evidence.sourceLabel}
        </span>
      </div>
      <p className="mt-2 text-body-sm text-ink-secondary">{evidence.summary}</p>
      {metrics.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {metrics.map(([key, value]) => (
            <li key={key} className="rounded-card bg-surface-subtle px-2 py-1 text-xs text-ink-primary">
              {`${key}: ${String(value)}`}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}
