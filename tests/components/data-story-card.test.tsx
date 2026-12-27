import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DataStoryCard } from '@/components/visuals/data-story-card'

describe('DataStoryCard 图文数据故事卡', () => {
  it('包含封面 SVG、分类色带、数据指标、标题、摘要与整卡热区', () => {
    const html = renderToStaticMarkup(
      <DataStoryCard
        href="/wiki/dim-decision-quality"
        title="决策质量：评什么、怎么评"
        summary="推荐是否真正帮助用户做出可执行的购买决策。"
        category="评测词条"
        metric="九维度 · 0–100 分"
        seed="story-dim-decision-quality"
        tone="teal"
      />,
    )
    expect(html).toContain('<svg')
    expect(html).toContain('role="img"')
    expect(html).toContain('决策质量：评什么、怎么评')
    expect(html).toContain('推荐是否真正帮助用户做出可执行的购买决策。')
    expect(html).toContain('评测词条')
    expect(html).toContain('九维度 · 0–100 分')
    expect(html).toContain('href="/wiki/dim-decision-quality"')
    expect(html).toContain('after:absolute after:inset-0')
    expect(html).toContain('text-ink-inverse')
    expect(html).toContain('bg-brand-teal')
    expect(html).toContain('rounded-card')
  })

  it('与 EditorialCard 使用同一套 token，不含字面色值与 use client', () => {
    const src = readFileSync('components/visuals/data-story-card.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('bg-surface-card')
    expect(src).toContain('border-surface-border')
    expect(src).toContain('shadow-card')
  })

  it('摘要缺省时不渲染空段落，默认色带为 indigo 且保留 focus-ring', () => {
    const html = renderToStaticMarkup(
      <DataStoryCard
        href="/wiki/dim-decision-quality"
        title="决策质量"
        category="评测词条"
        metric="九维度 · 0–100 分"
        seed="story-dim-decision-quality"
      />,
    )
    expect(html).not.toContain('line-clamp-3')
    expect(html).toContain('bg-brand-indigo')
    expect(html).toContain('focus-ring')
  })
})
