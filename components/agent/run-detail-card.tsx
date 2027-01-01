// components/agent/run-detail-card.tsx
import type { AgentRunItemView } from '@/lib/agent/queries'
import type { RunSummary } from './presets'

export function RunDetailCard({
  summary,
  items,
  title = '运行汇总',
}: {
  summary: RunSummary
  items: AgentRunItemView[]
  title?: string
}) {
  const metrics = [
    { label: '通过率', value: `${summary.passRate}%` },
    { label: '平均分', value: String(summary.averageScore) },
    { label: '耗时', value: `${summary.totalDurationMs} ms` },
    { label: 'Token', value: String(summary.totalTokens) },
  ]

  return (
    <div className="mt-4 space-y-4 rounded-card border border-surface-border bg-surface-subtle p-4">
      <div>
        <h4 className="text-section font-semibold text-ink-primary">{title}</h4>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-lg border border-surface-border bg-surface-card p-3">
              <dt className="text-xs text-ink-muted">{metric.label}</dt>
              <dd className="mt-1 text-base font-semibold text-brand-indigo">{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {items.length > 0 ? (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-card border border-surface-border bg-surface-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-sm font-semibold text-ink-primary">
                  {item.caseIndex + 1}. {item.title}
                </h5>
                <span className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${
                  item.passed
                    ? 'bg-brand-teal text-ink-inverse'
                    : 'bg-brand-coral text-ink-inverse'
                }`}>
                  {item.passed ? '通过' : '未通过'}
                  {item.score === null ? ' · 未评分' : ` · ${item.score} 分`}
                </span>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">评测提示：{item.prompt}</p>
              <p className="mt-2 whitespace-pre-wrap text-body-sm text-ink-primary">
                模型输出：{item.modelOutput || '（无输出）'}
              </p>
              {item.reason ? (
                <p className="mt-2 text-body-sm text-ink-secondary">评分理由：{item.reason}</p>
              ) : null}
              {item.error ? (
                <p className="mt-2 text-body-sm text-brand-coral" role="alert">
                  错误：{item.error}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-ink-muted">
                耗时 {item.durationMs} ms · Token {item.promptTokens + item.completionTokens}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
