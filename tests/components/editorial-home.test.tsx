import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialHome } from '@/components/home/editorial-home'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { ContentItem } from '@/lib/db/schema'
import type { CommunityTopicView } from '@/lib/community-queries'

const sampleItem: ContentItem = {
  id: 'c1', type: 'wiki', slug: 'concept-benchmark-composition',
  title: '评测集构成', status: 'published', createdAt: 0, updatedAt: 0,
  publishedAt: 0, summary: '由任务样本、期望输出、评分标准与元数据四部分构成。',
  tags: null, source: null, dataDate: null, aiGenerated: null, demo: null,
}

describe('EditorialHome 首页 Agent 工作台版式', () => {
  it('空库时首屏呈现 Agent 工作台、数据带与空态，且不抛错', () => {
    const html = renderToStaticMarkup(<EditorialHome publishedCount={0} items={[]} />)
    expect(html).toContain('中文 AI 购物助手评测平台')
    expect(html).toContain('告诉 Agent 你想完成什么评测任务')
    expect(html).toContain('快捷任务')
    expect(html).toContain('站内确定性模式')
    expect(html).toContain('Agent 工具与证据口径')
    expect(html).toContain('评测罗盘（九维度）')
    expect(html).toContain('还没有已发布的内容')
    expect(html).toContain('内容需经人工审核后才会出现在这里。')
    expect(html).toContain('>0<')
    expect(html).not.toContain('>32<')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html).toContain('href="/methodology"')
    expect(html).toContain('href="/about"')
    expect(html).not.toContain('href="/agent"')
  })

  it('有已发布内容时以图文卡片呈现，数据概览带随数量变化', () => {
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={7} items={[sampleItem]} modelConfigured modelApiKeyMask="****9876" />,
    )
    expect(html).toContain('>7<')
    expect(html).toContain('>9<')
    expect(html).toContain('>4<')
    expect(html).toContain('共享模型已启用 · ****9876')
    expect(html).toContain('href="/wiki/concept-benchmark-composition"')
    expect(html).toContain('评测集构成')
    expect(html).toContain('role="img"')
    expect(html).not.toContain('还没有已发布的内容')
  })

  it('传入已发布社区话题时在最新内容与发布审核说明之间呈现社区热议', () => {
    const topic: CommunityTopicView = {
      id: 't1', kind: 'topic', title: '决策质量维度怎么对比',
      body: '想讨论一下各助手在决策质量上的差异。',
      dimensionId: 'decision-quality', relatedContentId: null, status: 'published',
      createdAt: Date.UTC(2026, 11, 27, 4), updatedAt: Date.UTC(2026, 11, 27, 4),
      author: { id: 'u1', username: 'alice_01', nickname: '爱丽丝', avatarSeed: 'u1' },
      relatedContent: null,
    }
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={0} items={[]} communityTopics={[topic]} />,
    )
    expect(html).toContain('社区热议')
    expect(html).toContain('决策质量维度怎么对比')
    expect(html).toContain('href="/community/t1"')
    expect(html).toContain('爱丽丝')
    expect(html).toContain('href="/community"')
    expect(html.indexOf('最新内容')).toBeLessThan(html.indexOf('社区热议'))
    expect(html.indexOf('社区热议')).toBeLessThan(html.indexOf('发布与审核说明'))
  })

  it('颜色仅来自 theme.extend 的 ink-inverse 系列，不使用内置白色工具类或字面色值', () => {
    const sourcePath = fileURLToPath(new URL('../../components/home/editorial-home.tsx', import.meta.url))
    const source = readFileSync(sourcePath, 'utf8')
    expect(source).not.toContain('text-white')
    expect(source).not.toContain('bg-white')
    expect(source).not.toContain('border-white')
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(source).toContain('text-ink-inverse')
  })
})
