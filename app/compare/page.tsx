import type { Metadata } from 'next'
import Link from 'next/link'
import { CompareTable } from '@/components/content/compare-table'
import { getDb } from '@/lib/db/client'
import { parseCompareIds } from '@/lib/compare'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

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

  let visual: PublishedVisualData = {
    preview: true,
    series: [...SAMPLE_PREVIEW_SERIES],
    publishedAssistants: [],
    scoresById: {},
  }
  try {
    visual = await loadPublishedVisualData(getDb())
  } catch {
    // 数据库不可用 → 无可用助手 → 示例预览 + 引导界面
  }

  const publishedSlugs = visual.publishedAssistants.map((p) => p.slug)
  const parsed = parseCompareIds(ids, publishedSlugs)
  const selectedHasDemo = parsed.ok && parsed.ids.some((slug) =>
    visual.publishedAssistants.some((p) => p.slug === slug && p.demo === true),
  )
  const preview = !parsed.ok || visual.preview || selectedHasDemo

  const selectedIds = new Set(
    parsed.ok
      ? visual.publishedAssistants
          .filter((p) => parsed.ids.includes(p.slug))
          .map((p) => p.id)
      : [],
  )
  const series = preview || !parsed.ok
    ? visual.series
    : visual.series.filter((s) => s.id != null && selectedIds.has(s.id))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-display font-semibold text-ink-primary">助手横向对比</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">最多对比 4 个助手的九维度评分。</p>
      </header>

      {parsed.ok && parsed.truncated ? (
        <p className="rounded-card border border-brand-amber bg-surface-subtle px-4 py-2 text-body-sm text-brand-amber">
          最多对比 4 个助手，已忽略其余项。
        </p>
      ) : null}
      {parsed.ok && parsed.ignored.length > 0 ? (
        <p className="rounded-card border border-surface-border bg-surface-subtle px-4 py-2 text-body-sm text-ink-secondary">
          已忽略无效或未发布的助手：{parsed.ignored.join('、')}
        </p>
      ) : null}

      <CompareTable series={series} preview={preview} guide />

      <p className="text-xs text-ink-muted">
        <Link href="/assistants" className="inline-flex min-h-11 items-center underline hover:text-brand-indigo focus-ring">
          返回助手档案库
        </Link>
      </p>
    </div>
  )
}
