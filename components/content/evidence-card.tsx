/** 证据卡：来源 + 数据日期 + 内容性质标注。 */
export interface EvidenceCardProps {
  source?: string
  dataDate?: number
  aiGenerated?: boolean
  demo?: boolean
}

function formatDate(value?: number): string | null {
  if (!value) return null
  // 8 位整数视为 YYYYMMDD（种子内容采用此格式）
  if (value >= 10000101 && value <= 99991231) {
    const s = String(value)
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
  }
  // 其余视为毫秒时间戳
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function EvidenceCard({ source, dataDate, aiGenerated, demo }: EvidenceCardProps) {
  const date = formatDate(dataDate)
  return (
    <div className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        {demo ? (
          <span className="rounded-pill bg-brand-amber/10 px-2 py-0.5 text-xs font-medium text-brand-amber">
            演示数据
          </span>
        ) : null}
        {aiGenerated ? (
          <span className="rounded-pill bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            AI 生成 · 待人工复核
          </span>
        ) : null}
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        {source ? (
          <div className="flex gap-2">
            <dt className="text-ink-muted">来源</dt>
            <dd className="text-ink-primary">{source}</dd>
          </div>
        ) : null}
        {date ? (
          <div className="flex gap-2">
            <dt className="text-ink-muted">数据日期</dt>
            <dd className="text-ink-primary">{date}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  )
}
