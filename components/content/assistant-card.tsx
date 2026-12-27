import Link from 'next/link'
import { BAND_COLORS, scoreBand } from '@/lib/visual-data'
import type { AssistantProfileView } from '@/lib/queries'

/** 助手卡片：名称、厂商、定位与综合分（色阶点 + 数值文本）。 */
export function AssistantCard({
  profile,
  averageScore,
}: {
  profile: AssistantProfileView
  averageScore?: number
}) {
  return (
    <li className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card transition-shadow hover:shadow-lift">
      <Link href={`/assistants/${profile.slug}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink-primary hover:underline">
              {profile.title}
            </h3>
            {profile.vendor ? (
              <p className="mt-1 text-xs text-ink-muted">厂商：{profile.vendor}</p>
            ) : null}
          </div>
          {averageScore != null ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-brand-ink px-2.5 py-1 text-sm font-semibold text-ink-inverse">
              <span className="h-2 w-2 rounded-pill" style={{ backgroundColor: BAND_COLORS[scoreBand(averageScore)] }} />
              {averageScore}
            </span>
          ) : null}
        </div>
        {profile.summary ?? profile.capability ? (
          <p className="mt-2 line-clamp-2 text-body-sm text-ink-secondary">
            {profile.summary ?? profile.capability}
          </p>
        ) : null}
      </Link>
    </li>
  )
}
