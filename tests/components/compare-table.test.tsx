import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CompareTable } from '@/components/content/compare-table'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS } from '@/scripts/seed-data'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const realSeries: VisualSeries[] = [
  { label: '真实助手甲', scores: Object.fromEntries(ids.map((id) => [id, 80])) },
  { label: '真实助手乙', scores: Object.fromEntries(ids.map((id) => [id, 68])) },
]

describe('CompareTable 可视化对比矩阵', () => {
  it('真实通道渲染 ScoreMatrix 且不带示例预览徽标', () => {
    const html = renderToStaticMarkup(<CompareTable series={realSeries} preview={false} />)
    expect(html).toContain('<table')
    expect(html).toContain('>80<')
    expect(html).toContain('>68<')
    expect(html).toContain('最优')
    expect(html).not.toContain(PREVIEW_LABEL)
  })

  it('示例通道渲染静态示例矩阵、预览徽标与 /assistants 引导', () => {
    const html = renderToStaticMarkup(<CompareTable series={[]} preview guide />)
    expect(html).toContain('<table')
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
    expect(html).toContain('请至少选择 2 个已发布的助手进行对比。')
    expect(html).toContain('href="/assistants"')
    for (const s of SAMPLE_PREVIEW_SERIES) expect(html).toContain(s.label)
    for (const a of SEED_ASSISTANTS) expect(html).not.toContain(a.title)
  })

  it('对比页走 publishedOnly() 统一入口并保留 parseCompareIds 语义', () => {
    const src = readFileSync('app/compare/page.tsx', 'utf8')
    expect(src).toContain('loadPublishedVisualData')
    expect(src).toContain('parseCompareIds')
    expect(src).toContain('parsed.truncated')
    expect(src).toContain('parsed.ignored')
    expect(src).not.toContain('listPendingContent')
  })
})
