import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AssistantCard } from '@/components/content/assistant-card'
import { CriteriaCard } from '@/components/content/criteria-card'
import { DefinitionCard } from '@/components/content/definition-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { ScoreCard } from '@/components/content/score-card'
import { WikiListItem } from '@/components/content/wiki-list-item'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantProfileView, AssistantScoreView, WikiEntryView } from '@/lib/queries'

describe('内容展示组件', () => {
  it('DefinitionCard 显示术语与定义', () => {
    const html = renderToStaticMarkup(
      <DefinitionCard term="幻觉率" definition="模型生成虚假信息的比例" />,
    )
    expect(html).toContain('幻觉率')
    expect(html).toContain('模型生成虚假信息的比例')
  })

  it('CriteriaCard 显示维度名、口径与证据要求', () => {
    const dim = EVALUATION_DIMENSIONS[0]
    const html = renderToStaticMarkup(<CriteriaCard {...dim} />)
    expect(html).toContain(dim.name)
    expect(html).toContain(dim.criteria)
    expect(html).toContain(dim.evidence)
  })

  it('EvidenceCard 显示来源与数据日期', () => {
    const html = renderToStaticMarkup(
      <EvidenceCard source="OpenCompass" dataDate={20261213} />,
    )
    expect(html).toContain('OpenCompass')
    expect(html).toContain('2026-12-13')
  })

  it('EvidenceCard 对 demo 内容显示演示数据标识', () => {
    const html = renderToStaticMarkup(<EvidenceCard demo aiGenerated />)
    expect(html).toContain('演示数据')
    expect(html).toContain('AI 生成')
  })

  it('ScoreCard 有评分时按维度顺序显示分数', () => {
    const scores: AssistantScoreView[] = [
      { id: 's1', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[0].id, score: 85, evidence: '实测' },
      { id: 's2', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[1].id, score: 70, evidence: '实测' },
    ]
    const html = renderToStaticMarkup(<ScoreCard scores={scores} demo={false} />)
    expect(html).toContain('85')
    expect(html).toContain('70')
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('ScoreCard demo=true 显示演示数据标识', () => {
    const html = renderToStaticMarkup(<ScoreCard scores={[]} demo />)
    expect(html).toContain('演示数据')
  })

  it('ScoreCard demo=true 即使有评分也显示待真实评测空态（防假分数误发布）', () => {
    const scores: AssistantScoreView[] = [
      { id: 's1', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[0].id, score: 85, evidence: '演示' },
    ]
    const html = renderToStaticMarkup(<ScoreCard scores={scores} demo />)
    expect(html).toContain('待真实评测')
    expect(html).not.toContain('>85<')
  })

  it('ScoreCard 每维度显示评分口径摘要', () => {
    const scores: AssistantScoreView[] = [
      { id: 's1', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[0].id, score: 85, evidence: '实测' },
    ]
    const html = renderToStaticMarkup(<ScoreCard scores={scores} demo={false} />)
    expect(html).toContain(EVALUATION_DIMENSIONS[0].criteria)
  })

  it('ScoreCard 无评分时显示待真实评测空态', () => {
    const html = renderToStaticMarkup(<ScoreCard scores={[]} demo={false} />)
    expect(html).toContain('待真实评测')
  })

  it('共享内容卡片统一使用编辑部设计 token，不再依赖 slate 调色板', () => {
    const dim = EVALUATION_DIMENSIONS[0]
    const criteriaHtml = renderToStaticMarkup(<CriteriaCard {...dim} />)
    const entry: WikiEntryView = {
      id: 'w1',
      type: 'wiki',
      slug: 'sample-entry',
      title: '示例词条',
      status: 'published',
      summary: '示例摘要',
      tags: null,
      source: null,
      dataDate: null,
      aiGenerated: null,
      demo: null,
      dimId: dim.id,
      method: '人工评测',
      scenario: '购物决策',
      term: null,
      body: null,
    }
    const wikiHtml = renderToStaticMarkup(<WikiListItem entry={entry} />)
    const profile: AssistantProfileView = {
      id: 'a1',
      slug: 'sample-assistant',
      title: '示例助手',
      vendor: '示例厂商',
      entryUrl: null,
      capability: '导购',
      summary: '示例助手摘要',
      source: null,
      dataDate: null,
      demo: null,
    }
    const assistantHtml = renderToStaticMarkup(
      <AssistantCard profile={profile} averageScore={88} />,
    )

    for (const html of [criteriaHtml, wikiHtml, assistantHtml]) {
      expect(html).toContain('border-surface-border')
      expect(html).toContain('bg-surface-card')
      expect(html).toContain('rounded-card')
      expect(html).toContain('shadow-card')
      expect(html).toContain('text-ink-primary')
      expect(html).not.toMatch(/slate-/)
    }
    expect(criteriaHtml).toContain('text-brand-ink')
    expect(criteriaHtml).toContain('text-ink-secondary')
    expect(wikiHtml).toContain('bg-surface-subtle')
    expect(wikiHtml).toContain('text-ink-secondary')
    expect(assistantHtml).toContain('bg-brand-ink')
    expect(assistantHtml).toContain('text-ink-inverse')
    expect(assistantHtml).toContain('text-ink-muted')
  })
})
