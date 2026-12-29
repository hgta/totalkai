import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConceptSection } from '@/components/content/concept-section'
import { DataStoryCard } from '@/components/visuals/data-story-card'
import { DimensionMap } from '@/components/visuals/dimension-map'

describe('方法论维度图谱与概念卡同源图文', () => {
  it('图谱位于九维度口径列表之前，且保留 CriteriaCard 与 ConceptSection', () => {
    const src = readFileSync('app/methodology/page.tsx', 'utf8')
    expect(src).toContain('<DimensionMap />')
    expect(src).toContain('<ConceptSection />')
    expect(src.indexOf('<DimensionMap />')).toBeLessThan(src.indexOf('EVALUATION_DIMENSIONS.map'))
    expect(src).toContain('<CriteriaCard {...dim} />')
  })

  it('DimensionMap 与 EVALUATION_DIMENSIONS 顺序一致', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    const ol = html.match(/<ol[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? ''
    expect(ol).toContain('需求澄清')
    expect(ol.indexOf('需求澄清')).toBeLessThan(ol.indexOf('商品检索准确性'))
  })

  it('ConceptSection 与 DataStoryCard 共用 CoverArt 封面、分类色带与整卡热区', () => {
    const conceptHtml = renderToStaticMarkup(<ConceptSection />)
    const storyHtml = renderToStaticMarkup(
      <DataStoryCard
        href="/wiki/concept-benchmark-composition"
        title="评测集构成"
        summary="摘要"
        category="评测词条"
        metric="九维度 · 0–100 分"
        seed="story-test"
        tone="indigo"
      />,
    )
    for (const html of [conceptHtml, storyHtml]) {
      expect(html).toContain('<svg')
      expect(html).toContain('rounded-card')
      expect(html).toContain('bg-surface-card')
      expect(html).toContain('border-surface-border')
      expect(html).toContain('shadow-card')
      expect(html).toContain('after:absolute after:inset-0')
      expect(html).toContain('bg-brand-indigo')
      expect(html).toContain('text-ink-inverse')
    }
  })
})
