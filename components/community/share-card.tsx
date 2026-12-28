import { CopyLinkButton } from '@/components/community/copy-link-button'

export function ShareCard({
  title,
  summary,
  url,
}: {
  title: string
  summary?: string | null
  url: string
}) {
  return (
    <aside aria-labelledby="share-card-heading" className="rounded-card border border-surface-border bg-surface-subtle p-4">
      <h3 id="share-card-heading" className="text-body-sm font-semibold text-ink-primary">分享这篇内容</h3>
      <div className="mt-3 rounded-card border border-surface-border bg-surface-card p-4">
        <p className="text-base font-semibold text-ink-primary">{title}</p>
        {summary ? <p className="mt-1 text-body-sm text-ink-secondary">{summary}</p> : null}
        <code className="mt-3 block break-all rounded-card bg-surface-canvas px-3 py-2 text-xs text-ink-muted">{url}</code>
      </div>
      <div className="mt-3">
        <CopyLinkButton url={url} />
      </div>
    </aside>
  )
}
