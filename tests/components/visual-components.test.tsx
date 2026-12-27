import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DataStoryCard } from '@/components/visuals/data-story-card'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS } from '@/scripts/seed-data'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
// 组件接收可变序列；展开冻结的示例常量供渲染测试使用
const sampleSeries: VisualSeries[] = [...SAMPLE_PREVIEW_SERIES]

describe('可视化组件族综合回归', () => {
  // 0–100 色阶边界与数值文本等价物：59/60/74/75/89/90 对应四档 token
  it('色阶边界 59/60/74/75/89/90 渲染对应 token 且始终有数值文本', () => {
    const boundary = [59, 60, 74, 75, 89, 90]
    const series: VisualSeries[] = [
      { label: '边界甲', scores: Object.fromEntries(ids.map((id, i) => [id, boundary[i] ?? null])) },
    ]
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    for (const v of boundary) expect(html).toContain(`>${v}<`)
    expect(html).toContain('text-brand-coral')
    expect(html).toContain('text-brand-amber')
    expect(html).toContain('text-brand-indigo')
    expect(html).toContain('text-brand-teal')
  })

  // SVG 可访问性：<title>/<desc>/role="img" 与数值或文字列表等价物
  it('每个 SVG 都有 <title>/<desc> 与数值或文字列表等价物', () => {
    const radar = renderToStaticMarkup(
      <DimensionRadar series={sampleSeries} title="示例雷达" preview />,
    )
    const map = renderToStaticMarkup(<DimensionMap />)
    for (const html of [radar, map]) {
      expect(html).toContain('<title')
      expect(html).toContain('<desc')
    }
    expect(radar).toContain('role="img"')
    // 图谱 SVG 含可点击节点，使用 role="group" 避免 role="img" 隐藏子节点语义
    expect(map).toContain('role="group"')
    expect(map).toContain('aria-labelledby="dimension-map-title dimension-map-desc"')
    expect(radar).toContain('58')
    expect(radar).toContain('94')
    for (const dim of EVALUATION_DIMENSIONS) {
      expect(radar).toContain(dim.name)
      expect(map).toContain(dim.name)
    }
  })

  // 示例预览徽标与 /about 数据说明链接，且不复刻种子助手标题
  it('三类评分可视化在 preview=true 时全部带示例徽标与 /about', () => {
    for (const html of [
      renderToStaticMarkup(<ScoreMatrix series={sampleSeries} preview />),
      renderToStaticMarkup(<RankingCard series={sampleSeries} preview />),
      renderToStaticMarkup(<DimensionRadar series={sampleSeries} title="示例" preview />),
    ]) {
      expect(html).toContain(PREVIEW_LABEL)
      expect(html).toContain('href="/about"')
      for (const a of SEED_ASSISTANTS) expect(html).not.toContain(a.title)
    }
  })

  // 示例预览不得复刻种子演示分数向量，也不得出现种子助手标题
  it('示例预览数据不复用种子 demo 分数与草稿/演示助手标题', () => {
    const demoVectors = SEED_ASSISTANTS.map((a) =>
      ids.map((id) => a.scores.find((s) => s.dimId === id)?.score ?? null),
    )
    for (const s of SAMPLE_PREVIEW_SERIES) {
      expect(SEED_ASSISTANTS.some((a) => a.title === s.label)).toBe(false)
      const vector = ids.map((id) => s.scores[id] ?? null)
      expect(demoVectors.some((d) => d.every((v, i) => v === vector[i]))).toBe(false)
    }
  })

  // 九维度顺序与真相源 EVALUATION_DIMENSIONS 同源
  it('九维度顺序与 EVALUATION_DIMENSIONS 一致（矩阵、图谱、雷达）', () => {
    const matrix = renderToStaticMarkup(<ScoreMatrix series={sampleSeries} preview={false} />)
    const map = renderToStaticMarkup(<DimensionMap />)
    const radar = renderToStaticMarkup(
      <DimensionRadar series={sampleSeries} title="顺序" preview={false} />,
    )
    for (let i = 1; i < EVALUATION_DIMENSIONS.length; i++) {
      const prev = EVALUATION_DIMENSIONS[i - 1].name
      const cur = EVALUATION_DIMENSIONS[i].name
      expect(matrix.indexOf(prev)).toBeLessThan(matrix.indexOf(cur))
      expect(map.indexOf(prev)).toBeLessThan(map.indexOf(cur))
      expect(radar.indexOf(prev)).toBeLessThan(radar.indexOf(cur))
    }
  })

  // 375px 首列 sticky、横向滚动容器与列宽保底
  it('375px 矩阵首列 sticky、其余可横向滚动且列宽保底', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={sampleSeries} preview />)
    expect(html).toContain('overflow-x-auto')
    expect(html.match(/sticky left-0/g)?.length).toBeGreaterThanOrEqual(9)
    expect(html).toContain('min-w-[640px]')
    expect(html).toContain('min-w-[120px]')
  })

  // 数据故事卡与概念卡共享 AA token 与整卡热区
  it('数据故事卡与概念卡共享 AA token 与整卡热区', () => {
    const story = renderToStaticMarkup(
      <DataStoryCard
        href="/wiki/concept-benchmark-composition"
        title="评测集构成"
        summary="摘要"
        category="评测词条"
        metric="九维度 · 0–100 分"
        seed="story-1"
        tone="indigo"
      />,
    )
    expect(story).toContain('after:absolute after:inset-0')
    expect(story).toContain('text-ink-inverse')
    expect(story).toContain('bg-brand-indigo')
    expect(story).toContain('rounded-card')
    expect(story).toContain('shadow-card')
  })

  // 静态资源门禁：零字面色值、零客户端指令、零外部图片
  it('所有可视化组件零字面色值、零 use client、零外部图片资源', () => {
    const files = [
      'components/visuals/preview-badge.tsx',
      'components/visuals/dimension-radar.tsx',
      'components/visuals/score-matrix.tsx',
      'components/visuals/ranking-card.tsx',
      'components/visuals/dimension-map.tsx',
      'components/visuals/data-story-card.tsx',
    ]
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      expect(src, file).not.toMatch(/#[0-9a-fA-F]{6}\b/)
      expect(src, file).not.toContain("'use client'")
      expect(src, file).not.toContain('<img')
    }
  })
})
