import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EvidenceCard } from '@/components/content/evidence-card'
import { ScoreCard } from '@/components/content/score-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'

const scores: AssistantScoreView[] = [
  { id: 's1', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[0].id, score: 92, evidence: '实测' },
  { id: 's2', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[1].id, score: 58, evidence: '实测' },
]

describe('助手档案可视化与 token 收敛', () => {
  it('ScoreCard 与 EvidenceCard 使用编辑部 token 且保留演示/空态语义', () => {
    const scoreHtml = renderToStaticMarkup(<ScoreCard scores={scores} demo={false} />)
    const evidenceHtml = renderToStaticMarkup(<EvidenceCard source="实测" dataDate={20261213} demo />)
    for (const html of [scoreHtml, evidenceHtml]) {
      expect(html).toContain('border-surface-border')
      expect(html).toContain('bg-surface-card')
      expect(html).toContain('rounded-card')
      expect(html).toContain('text-ink-primary')
      expect(html).not.toMatch(/slate-/)
    }
    expect(scoreHtml).toContain('text-brand-teal')
    expect(scoreHtml).toContain('text-brand-coral')
    expect(evidenceHtml).toContain('演示数据')
    expect(renderToStaticMarkup(<ScoreCard scores={scores} demo />)).toContain('待真实评测')
  })

  it('档案库页接入雷达与榜单，显式传递 preview 且只走 publishedOnly 入口', () => {
    const src = readFileSync('app/assistants/page.tsx', 'utf8')
    expect(src).toContain('loadPublishedVisualData')
    expect(src).toContain('<DimensionRadar')
    expect(src).toContain('<RankingCard')
    expect(src).toContain('preview={visual.preview}')
    expect(src).not.toContain('listPendingContent')
  })

  it('详情页仅在非 demo 且有真实评分时显示雷达，保留 metadata 与 notFound', () => {
    const src = readFileSync('app/assistants/[slug]/page.tsx', 'utf8')
    expect(src).toContain('generateMetadata')
    expect(src).toContain('notFound()')
    expect(src).toContain('demo')
    expect(src).toContain('<DimensionRadar')
    expect(src).toContain('preview={false}')
    expect(src).not.toMatch(/slate-/)
  })

  it('单序列雷达作为详情页图形等价物输出数值', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar
        series={[{ label: '已发布助手', scores: Object.fromEntries(scores.map((s) => [s.dimId, s.score])) }]}
        title="已发布助手 九维度评分图"
        preview={false}
      />,
    )
    expect(html).toContain('92')
    expect(html).toContain('58')
    expect(html).toContain('—')
  })
})
