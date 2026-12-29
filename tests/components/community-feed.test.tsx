import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CommunityFeed } from '@/components/home/community-feed'
import type { CommunityTopicView } from '@/lib/community-queries'

const topic: CommunityTopicView = {
  id: 't1', kind: 'topic', title: '决策质量维度怎么对比',
  body: '想讨论一下各助手在决策质量上的差异。',
  dimensionId: 'decision-quality', relatedContentId: null, status: 'published',
  createdAt: Date.UTC(2026, 11, 27, 4), updatedAt: Date.UTC(2026, 11, 27, 4),
  author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
  relatedContent: null,
}

describe('首页社区热议动态流', () => {
  it('空列表显示引导空态', () => {
    const html = renderToStaticMarkup(<CommunityFeed topics={[]} />)
    expect(html).toContain('社区热议')
    expect(html).toContain('社区还没有已通过审核的话题')
    expect(html).toContain('href="/community/new"')
  })

  it('仅渲染传入的已发布话题并链接到详情页', () => {
    const html = renderToStaticMarkup(<CommunityFeed topics={[topic]} />)
    expect(html).toContain('社区热议')
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('href="/community"')
    expect(html).toContain('决策质量')
    expect(html).toContain('2026-12-27 12:00')
  })
})
