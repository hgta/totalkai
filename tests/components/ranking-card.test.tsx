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

  it('两个序列均无有效分时按标签确定性排序，与输入顺序无关', () => {
    const emptyA: VisualSeries = { label: '甲助手', scores: {} }
    const emptyB: VisualSeries = { label: '乙助手', scores: {} }
    const withScore: VisualSeries = { label: '丙助手', scores: { [ids[0]]: 80 } }
    for (const order of [
      [emptyA, emptyB, withScore],
      [emptyB, emptyA, withScore],
      [withScore, emptyA, emptyB],
    ]) {
      const html = renderToStaticMarkup(<RankingCard series={order} preview={false} />)
      expect(html.indexOf('丙助手')).toBeLessThan(html.indexOf('甲助手'))
      expect(html.indexOf('甲助手')).toBeLessThan(html.indexOf('乙助手'))
    }
  })

  it('preview=true 显示示例预览徽标与 /about 链接', () => {
    const html = renderToStaticMarkup(<RankingCard series={series} preview />)
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })
})
