import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialCard } from '@/components/content/editorial-card'

describe('EditorialCard 图文卡片', () => {
  it('渲染封面、分类、标题、摘要与元数据，并链接到详情页', () => {
    const html = renderToStaticMarkup(
      <EditorialCard
        href="/wiki/concept-benchmark-composition"
        title="评测集构成"
        summary="由任务样本、期望输出、评分标准与元数据四部分构成。"
        category="评测集"
        meta="wiki · /wiki/concept-benchmark-composition"
        seed="concept-benchmark-composition"
        tone="indigo"
      />,
    )
    expect(html).toContain('href="/wiki/concept-benchmark-composition"')
    expect(html).toContain('评测集构成')
    expect(html).toContain('由任务样本、期望输出、评分标准与元数据四部分构成。')
    expect(html).toContain('评测集')
    expect(html).toContain('wiki · /wiki/concept-benchmark-composition')
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="评测集封面：评测集构成"')
  })

  it('摘要为空时不渲染空段落', () => {
    const html = renderToStaticMarkup(
      <EditorialCard href="/reviews/a" title="A" category="文章" seed="a" />,
    )
    expect(html.match(/<p /g)).toBeNull()
  })
})
