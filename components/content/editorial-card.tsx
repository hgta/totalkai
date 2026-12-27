import type { ReactNode } from 'react'
import Link from 'next/link'
import { CoverArt, type CoverTone } from '@/components/visuals/cover-art'

export interface EditorialCardProps {
  href: string
  title: string
  summary?: string | null
  category: string
  meta?: ReactNode
  seed: string
  tone?: CoverTone
}

const BAND_TONE: Record<CoverTone, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

export function EditorialCard({
  href,
  title,
  summary,
  category,
  meta,
  seed,
  tone = 'indigo',
}: EditorialCardProps) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift">
      <div className="relative h-40 w-full overflow-hidden sm:h-44">
        <CoverArt seed={seed} tone={tone} label={`${category}封面：${title}`} />
        <span
          className={`absolute bottom-0 left-0 inline-flex min-h-8 items-center px-3 text-xs font-semibold text-ink-inverse ${BAND_TONE[tone]}`}
        >
          {category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-semibold leading-snug text-ink-primary">
          <Link href={href} className="focus-ring hover:text-brand-indigo hover:underline after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {summary ? (
          <p className="mt-2 text-body-sm text-ink-secondary">{summary}</p>
        ) : null}
        {meta ? (
          <p className="mt-auto pt-4 text-xs text-ink-muted">{meta}</p>
        ) : null}
      </div>
    </article>
  )
}
