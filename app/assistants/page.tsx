import type { Metadata } from 'next'
import { AssistantCard } from '@/components/content/assistant-card'
import { EmptyState } from '@/components/empty-state'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { getDb } from '@/lib/db/client'
import { computeAverageScore } from '@/lib/score-utils'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '助手档案库',
  description: '主流中文 AI 购物助手的厂商、入口、能力范围与九维度评分档案。',
}

export default async function AssistantsPage() {
  let visual: PublishedVisualData = {
    preview: true,
    series: [...SAMPLE_PREVIEW_SERIES],
    publishedAssistants: [],
    scoresById: {},
  }
  try {
    visual = await loadPublishedVisualData(getDb())
  } catch {
    // 数据库不可用降级为空列表
  }

  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">助手档案库</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          厂商、入口与能力范围等客观信息，以及基于九维度体系的评分档案。
        </p>
      </header>

      <section className="grid gap-5 lg:grid-cols-2">
        <DimensionRadar series={visual.series} title="九维度评分雷达" preview={visual.preview} />
        <RankingCard series={visual.series} preview={visual.preview} />
      </section>

      {visual.publishedAssistants.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visual.publishedAssistants.map((p) => (
            <AssistantCard
              key={p.id}
              profile={p}
              averageScore={p.demo === true ? undefined : computeAverageScore(visual.scoresById[p.id] ?? [])}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="暂无已发布的助手档案" />
      )}
    </div>
  )
}
