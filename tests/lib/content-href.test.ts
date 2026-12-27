import { describe, expect, it } from 'vitest'
import { contentItemHref } from '@/lib/content-href'

describe('contentItemHref 内容路由映射', () => {
  it('按内容类型映射到既有前台路由', () => {
    expect(contentItemHref({ type: 'wiki', slug: 'concept-a' })).toBe('/wiki/concept-a')
    expect(contentItemHref({ type: 'assistant_profile', slug: 'demo-bot' })).toBe('/assistants/demo-bot')
    expect(contentItemHref({ type: 'review_article', slug: 'report-1' })).toBe('/reviews/report-1')
  })
})
