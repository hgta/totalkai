import { describe, expect, it } from 'vitest'
import { buildSitemapEntries } from '@/lib/sitemap'
import type { ContentItem } from '@/lib/sitemap'

const item = (type: string, slug: string): ContentItem => ({
  id: slug,
  type: type as ContentItem['type'],
  slug,
  title: slug,
  status: 'published',
  createdAt: 1,
  updatedAt: 1,
  publishedAt: 1,
  summary: null,
  tags: null,
  source: null,
  dataDate: null,
  aiGenerated: null,
  demo: null,
})

describe('sitemap 条目构建', () => {
  it('静态路由始终收录', () => {
    const entries = buildSitemapEntries([], 'https://totalk.ai')
    const urls = entries.map((e) => e.url)
    expect(urls).toContain('https://totalk.ai/')
    expect(urls).toContain('https://totalk.ai/wiki')
    expect(urls).toContain('https://totalk.ai/methodology')
  })

  it('已发布内容按类型生成对应 URL', () => {
    const entries = buildSitemapEntries(
      [item('wiki', 'hallucination'), item('assistant_profile', 'shopbot'), item('review_article', 'review-1')],
      'https://totalk.ai',
    )
    const urls = entries.map((e) => e.url)
    expect(urls).toContain('https://totalk.ai/wiki/hallucination')
    expect(urls).toContain('https://totalk.ai/assistants/shopbot')
    expect(urls).toContain('https://totalk.ai/reviews/review-1')
  })

  it('只收录传入的已发布内容（草稿在调用前已被过滤）', () => {
    const entries = buildSitemapEntries([item('wiki', 'pub')], 'https://totalk.ai')
    expect(entries.filter((e) => e.url.includes('/wiki/pub'))).toHaveLength(1)
    expect(entries.some((e) => e.url.includes('draft'))).toBe(false)
  })

  it('URL 使用传入站点地址且去除尾部斜杠', () => {
    const entries = buildSitemapEntries([item('wiki', 'x')], 'https://example.com/')
    expect(entries.every((e) => e.url.startsWith('https://example.com/'))).toBe(true)
    expect(entries.some((e) => e.url.includes('//wiki'))).toBe(false)
  })
})
