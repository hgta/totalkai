import type { Metadata } from 'next'
import Link from 'next/link'
import { CompareTable } from '@/components/content/compare-table'
import { getDb } from '@/lib/db/client'
import { parseCompareIds } from '@/lib/compare'
import { getAssistantBySlug, getScoresForAssistant, listAssistantProfiles } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '助手横向对比',
  description: '选择 2–4 个 AI 购物助手，按九维度横向对比评分。',
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>
}) {
  const { ids } = await searchParams

  let publishedSlugs: string[] = []
  try {
    publishedSlugs = (await listAssistantProfiles(getDb())).map((p) => p.slug)
  } catch {
    // 数据库不可用 → 无可用助手 → 引导界面
  }

  const parsed = parseCompareIds(ids, publishedSlugs)

  if (!parsed.ok) {
    return (
      <div>
        <header className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">助手横向对比</h1>
        </header>
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm text-slate-600">请至少选择 2 个已发布的助手进行对比。</p>
          <Link
            href="/assistants"
            className="mt-4 inline-block rounded-md bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700"
          >
            去选择助手
          </Link>
        </div>
      </div>
    )
  }

  const db = getDb()
  const assistants = (
    await Promise.all(parsed.ids.map((slug) => getAssistantBySlug(db, slug)))
  ).filter((a): a is NonNullable<typeof a> => Boolean(a))

  const scoresByAssistant: Record<string, Record<string, number>> = {}
  const demoFlags: Record<string, boolean> = {}
  await Promise.all(
    assistants.map(async (a) => {
      const scores = await getScoresForAssistant(db, a.id)
      const byDim: Record<string, number> = {}
      for (const s of scores) {
        if (s.dimId && s.score != null) byDim[s.dimId] = s.score
      }
      scoresByAssistant[a.id] = byDim
      demoFlags[a.id] = a.demo === true
    }),
  )

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">助手横向对比</h1>
        <p className="mt-2 text-sm text-slate-600">最多对比 4 个助手的九维度评分。</p>
      </header>

      {parsed.truncated ? (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          最多对比 4 个助手，已忽略其余项。
        </p>
      ) : null}
      {parsed.ignored.length > 0 ? (
        <p className="mb-4 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
          已忽略无效或未发布的助手：{parsed.ignored.join('、')}
        </p>
      ) : null}

      <CompareTable
        assistants={assistants}
        scoresByAssistant={scoresByAssistant}
        demoFlags={demoFlags}
      />
      <p className="mt-4 text-xs text-slate-500">
        <Link href="/assistants" className="underline">
          返回助手档案库
        </Link>
      </p>
    </div>
  )
}
