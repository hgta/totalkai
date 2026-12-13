import Link from 'next/link'
import type { WikiEntryView } from '@/lib/queries'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'

/** 知识库列表项：标题 + 摘要 + 场景/维度标签，点击进入详情。 */
export function WikiListItem({ entry }: { entry: WikiEntryView }) {
  const dimName = entry.dimId ? DIMENSION_BY_ID[entry.dimId]?.name : null
  return (
    <li className="rounded-lg border border-slate-200 p-4 transition-colors hover:border-slate-300">
      <Link href={`/wiki/${entry.slug}`} className="block">
        <h3 className="text-base font-semibold text-slate-900 hover:underline">{entry.title}</h3>
        {entry.summary ? (
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{entry.summary}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {entry.scenario ? (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{entry.scenario}</span>
          ) : null}
          {dimName ? (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{dimName}</span>
          ) : null}
          {entry.method ? (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{entry.method}</span>
          ) : null}
        </div>
      </Link>
    </li>
  )
}
