import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CriteriaCard } from '@/components/content/criteria-card'
import { DefinitionCard } from '@/components/content/definition-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { ScoreCard } from '@/components/content/score-card'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'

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
})
