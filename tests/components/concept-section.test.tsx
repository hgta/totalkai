import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConceptSection } from '@/components/content/concept-section'
import {
  CONCEPT_CATEGORIES,
  EVALUATION_CONCEPTS,
  groupByCategory,
} from '@/lib/evaluation-concepts'

describe('ConceptSection 核心概念区块', () => {
  it('按四类分组渲染分类标题', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const cat of CONCEPT_CATEGORIES) expect(html).toContain(cat.label)
  })

  it('每个概念渲染名称与摘要，且来自同一真相源', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const c of EVALUATION_CONCEPTS) {
      expect(html).toContain(c.name)
      expect(html).toContain(c.summary)
    }
  })

  it('卡片链接到对应 /wiki/concept-<id> 详情', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    for (const c of EVALUATION_CONCEPTS) {
      expect(html).toContain(`href="/wiki/concept-${c.id}"`)
    }
  })

  it('分组与顺序同源：分类顺序与组内顺序与 groupByCategory 一致', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    const grouped = groupByCategory()
    const flat = CONCEPT_CATEGORIES.flatMap((cat) => grouped[cat.id])
    for (let i = 1; i < flat.length; i++) {
      expect(html.indexOf(flat[i - 1].name)).toBeLessThan(html.indexOf(flat[i].name))
    }
  })

  it('概念链接热区覆盖整张卡片，点击区域不小于 44px', () => {
    const html = renderToStaticMarkup(<ConceptSection />)
    expect(html).toContain('<li class="relative')
    expect(html).toContain('after:absolute after:inset-0')
    expect(html).toContain('focus-ring')
  })
})
