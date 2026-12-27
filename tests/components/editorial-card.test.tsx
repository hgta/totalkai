import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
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

  it('分类色带颜色仅来自 theme.extend 的 text-ink-inverse，不使用 text-white 或字面色值', () => {
    const sourcePath = fileURLToPath(new URL('../../components/content/editorial-card.tsx', import.meta.url))
    const source = readFileSync(sourcePath, 'utf8')
    expect(source).not.toContain('text-white')
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(source).toContain('text-ink-inverse')

    // CoverArt 的 SVG 色值取自 tailwind.config.ts；这里仅检查卡片自身标记。
    const html = renderToStaticMarkup(
      <EditorialCard href="/reviews/a" title="A" category="文章" seed="a" />,
    ).replace(/<svg[\s\S]*?<\/svg>/g, '')
    expect(html).not.toContain('text-white')
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(html).toContain('text-ink-inverse')
  })

  it('标题链接热区拉伸至整张卡片，并保留 focus-ring 与 hover 效果', () => {
    const html = renderToStaticMarkup(
      <EditorialCard href="/reviews/a" title="A" category="文章" seed="a" />,
    )
    expect(html).toContain('<article class="group relative')
    expect(html).toContain('after:absolute after:inset-0')
    expect(html).toContain('focus-ring')
    expect(html).toContain('hover:text-brand-indigo')
  })

  it('meta 支持 ReactNode，以便渲染 <time> 语义标签', () => {
    const html = renderToStaticMarkup(
      <EditorialCard
        href="/reviews/a"
        title="A"
        category="文章"
        meta={<time dateTime="2026-12-27T00:00:00.000Z">2026-12-27</time>}
        seed="a"
      />,
    )
    expect(html).toContain('<time dateTime="2026-12-27T00:00:00.000Z">2026-12-27</time>')
  })
})
