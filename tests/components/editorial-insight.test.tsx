import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialHome } from '@/components/home/editorial-home'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS } from '@/scripts/seed-data'
import type { ContentItem } from '@/lib/db/schema'

const publishedItem: ContentItem = {
  id: 'w1',
  type: 'wiki',
  slug: 'dim-decision-quality',
  title: '决策质量：评什么、怎么评',
  status: 'published',
  createdAt: 1,
  updatedAt: 1,
  publishedAt: 1,
  summary: '推荐是否真正帮助用户做出可执行的购买决策。',
  tags: null,
  source: null,
  dataDate: null,
  aiGenerated: null,
  demo: null,
}

describe('首页评测洞察主区', () => {
  it('罗盘之后、核心概念之前插入雷达与榜单，示例态带预览徽标与 /about', () => {
    const html = renderToStaticMarkup(<EditorialHome publishedCount={32} items={[publishedItem]} />)
    expect(html).toContain('评测洞察')
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
    expect(html).toContain('综合分榜单')
    expect(html).toContain('<svg')
    for (const s of SAMPLE_PREVIEW_SERIES) expect(html).toContain(s.label)
    expect(html.indexOf('评测罗盘（九维度）')).toBeLessThan(html.indexOf('评测洞察'))
    expect(html.indexOf('评测洞察')).toBeLessThan(html.indexOf('>核心概念<'))
    expect(html.indexOf('评测洞察')).toBeLessThan(html.indexOf('最新内容'))
    expect(html).toContain('href="/wiki/dim-decision-quality"')
    expect(html).toContain('九维度 · 0–100 分')
    for (const a of SEED_ASSISTANTS) expect(html).not.toContain(a.title)
    expect(html).toContain('>9<')
    expect(html).toContain('>32<')
    expect(html).toContain('>4<')
  })

  it('显式 preview=false 时不显示示例预览徽标', () => {
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={1} items={[publishedItem]} preview={false} visualSeries={[]} />,
    )
    expect(html).not.toContain(PREVIEW_LABEL)
    expect(html).toContain(EVALUATION_DIMENSIONS[0].name)
  })

  it('无已发布内容时评测洞察的数据故事子区不渲染卡片，空态文案保留', () => {
    const html = renderToStaticMarkup(<EditorialHome publishedCount={0} items={[]} />)
    expect(html).toContain('还没有已发布的内容')
    expect(html).not.toContain('九维度 · 0–100 分')
  })
})
