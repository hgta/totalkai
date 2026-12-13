import Link from 'next/link'
import type { AssistantProfileView } from '@/lib/queries'

/** 助手卡片：名称、厂商、定位与综合分。 */
export function AssistantCard({
  profile,
  averageScore,
}: {
  profile: AssistantProfileView
  averageScore?: number
}) {
  return (
    <li className="rounded-lg border border-slate-200 p-4 transition-colors hover:border-slate-300">
      <Link href={`/assistants/${profile.slug}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 hover:underline">
              {profile.title}
            </h3>
            {profile.vendor ? (
              <p className="mt-1 text-xs text-slate-500">厂商：{profile.vendor}</p>
            ) : null}
          </div>
          {averageScore != null ? (
            <span className="shrink-0 rounded-md bg-slate-800 px-2.5 py-1 text-sm font-semibold text-white">
              {averageScore}
            </span>
          ) : null}
        </div>
        {profile.summary ?? profile.capability ? (
          <p className="mt-2 line-clamp-2 text-sm text-slate-600">
            {profile.summary ?? profile.capability}
          </p>
        ) : null}
      </Link>
    </li>
  )
}
