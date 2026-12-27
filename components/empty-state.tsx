import { CoverArt } from '@/components/visuals/cover-art'

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center rounded-panel border border-dashed border-surface-border bg-surface-card p-6 text-center sm:p-10">
      <div className="h-32 w-full max-w-xs overflow-hidden rounded-card">
        <CoverArt seed="empty-state" tone="ink" label="空态示意图形" />
      </div>
      <p className="mt-5 text-base font-semibold text-ink-primary">{title}</p>
      {description ? <p className="mt-2 max-w-md text-body-sm text-ink-secondary">{description}</p> : null}
    </div>
  )
}
