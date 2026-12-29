import type { JSX } from 'react'
import Link from 'next/link'
import { CoverArt, type CoverTone } from './cover-art'

export interface DataStoryCardProps {
  href: string
  title: string
  summary?: string | null
  category: string
  metric: string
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

/** 图文数据故事卡：与 EditorialCard 共用封面、分类色带与整卡热区，另附数据指标。 */
export function DataStoryCard({
  href,
  title,
  summary,
  category,
  metric,
  seed,
  tone = 'indigo',
}: DataStoryCardProps): JSX.Element {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift">
      <div className="relative h-40 w-full overflow-hidden sm:h-44">
        <CoverArt seed={seed} tone={tone} label={`${category}封面：${title}`} />
        <span className={`absolute bottom-0 left-0 inline-flex min-h-8 items-center px-3 text-xs font-semibold text-ink-inverse ${BAND_TONE[tone]}`}>
          {category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="inline-flex self-start rounded-pill bg-surface-subtle px-3 py-1 text-xs font-semibold text-brand-ink">
          {metric}
        </p>
        <h3 className="mt-3 text-base font-semibold leading-snug text-ink-primary">
          <Link href={href} className="focus-ring hover:text-brand-indigo hover:underline after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {summary ? (
          <p className="mt-2 line-clamp-3 text-body-sm text-ink-secondary">{summary}</p>
        ) : null}
      </div>
    </article>
  )
}
