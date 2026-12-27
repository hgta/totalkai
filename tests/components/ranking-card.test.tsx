import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RankingCard } from '@/components/visuals/ranking-card'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id) => [id, 70])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 95 : 80])) },
]

describe('RankingCard 榜单卡', () => {
  it('按平均分降序显示名次、均分与最优维度文本', () => {
    const html = renderToStaticMarkup(<RankingCard series={series} preview={false} />)
    expect(html).toContain('第 1 名')
    expect(html).toContain('第 2 名')
    expect(html).toContain('82')
    expect(html).toContain('70')
    expect(html).toContain(EVALUATION_DIMENSIONS[0].name)
    expect(html.indexOf('示例乙')).toBeLessThan(html.indexOf('示例甲'))
  })

  it('preview=true 显示示例预览徽标与 /about 链接', () => {
    const html = renderToStaticMarkup(<RankingCard series={series} preview />)
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })
})
