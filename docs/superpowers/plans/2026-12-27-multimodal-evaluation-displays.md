---
change: multimodal-evaluation-displays
design-doc: docs/superpowers/specs/2026-12-27-multimodal-evaluation-displays-design.md
base-ref: 263fda8f288440f4728d6639e4fee05cad1f2dae
archived-with: 2026-12-27-multimodal-evaluation-displays
---

# 评测数据多模态展示 实施计划

> **给 agentic worker：** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐个实施。步骤用 `- [ ]` 勾选框跟踪。
> 本计划基于 `base-ref: 263fda8f288440f4728d6639e4fee05cad1f2dae`，把 `openspec/changes/multimodal-evaluation-displays/tasks.md` 的 13 项任务（1.1–4.2）拆解为可执行、TDD 先红后绿的步骤，对齐技术设计 `docs/superpowers/specs/2026-12-27-multimodal-evaluation-displays-design.md` 与三个 delta spec（`multimodal-evaluation-displays`、`assistant-comparison`、`evaluation-concepts`）。

**Goal:** 在「前沿数据编辑部」token 与本地 SVG 封面基础上，以零新增依赖的纯服务端 SVG / 表格组件族呈现九维度评分、对比矩阵、榜单与图文数据故事，严格隔离草稿与 demo 评分，并在真实助手发布后无需改版式即可自动切换真实通道。

**Architecture:** 查询层只走 `lib/queries.ts` 既有 `publishedOnly()` 系列函数；`lib/sample-preview.ts` 为纯静态常量、不导入任何数据库模块；`lib/visual-data.ts` 提供统一视图模型 `VisualSeries`、`buildVisualData()` 与 `scoreBand()`；`lib/visual-channel.ts` 依据「已发布助手 ≥ 2 且存在非 demo 的已发布评分」显式产生 `preview: boolean` 与 `series`，由共享 `PreviewBadge` 强制渲染「示例预览 · 非真实评测结论」+ `/about` 链接。全部颜色从 `tailwind.config.ts` 的 `theme.extend` 读取（复用 `components/visuals/cover-art.tsx` 模式），九维度口径始终取 `EVALUATION_DIMENSIONS`。

**Tech Stack:** Next.js 15.5.28 App Router / React 19 / TypeScript strict / Tailwind CSS 3.4.17 / Vitest 2.1（`renderToStaticMarkup`、`environment: 'node'`）/ npm scripts（`npm test`、`npm run typecheck`、`npm run lint`、`npm run build`）。零新增运行时依赖。

## 任务进度清单

- [x] Task 1: 视图模型、预览徽标与九维度雷达（对应 tasks.md 1.1）
- [x] Task 2: 色阶对比矩阵（对应 tasks.md 1.2）
- [x] Task 3: 榜单卡片与九维度关系图谱（对应 tasks.md 1.3）
- [x] Task 4: 图文数据故事卡（对应 tasks.md 1.4）
- [x] Task 5: 静态示例预览数据（对应 tasks.md 2.1）
- [x] Task 6: 真实/示例通道选择与徽标门禁（对应 tasks.md 2.2）
- [x] Task 7: 草稿隔离数据入口与发布后自动切换回归（对应 tasks.md 2.3）
- [x] Task 8: 对比页接入可视化矩阵与示例预览（对应 tasks.md 3.1）
- [x] Task 9: 首页「评测洞察」主区与数据故事卡（对应 tasks.md 3.2）
- [x] Task 10: 方法论页维度图谱与同源概念卡（对应 tasks.md 3.3）
- [x] Task 11: 助手档案页容器与评分卡收敛（对应 tasks.md 3.4）
- [x] Task 12: 综合组件与查询回归测试（对应 tasks.md 4.1）
- [x] Task 13: 全量验证、门禁与视觉复核（对应 tasks.md 4.2）

## Global Constraints

- 工作目录：`D:\vip\AI\code\totalkai`；基线提交 `263fda8f288440f4728d6639e4fee05cad1f2dae`；Node ≥ 20，TypeScript strict，禁止 `any`；注释、文档与 commit message 用简体中文。
- 零新增运行时依赖；不修改 `package.json`、`package-lock.json`、`tailwind.config.ts`（仅读取其 `theme.extend`）、`.comet.yaml`、数据库 schema、迁移脚本或 `scripts/seed-data.ts`。
- 所有可视化组件为 React Server Component（禁止 `'use client'`）；颜色仅来自 `tailwind.config.ts` 的 `theme.extend`（复用 `components/visuals/cover-art.tsx` 从配置读取的模式），组件源码不得出现字面色值 `#xxxxxx`，正文对比度遵循 AA 守护（≥ 4.5:1）。
- 分制为 **0–100**（`lib/score-utils.ts` 的 `computeAverageScore` 校验 `0 <= score <= 100`，`scripts/seed-data.ts` 演示分 63–89）；色阶 `<60` 珊瑚 / `60–74` 琥珀 / `75–89` 靛蓝 / `≥90` 青绿，始终配数值文本，不允许仅靠颜色传达信息。OpenSpec `design.md` 的 0–100 口径与 `evaluation-concepts` delta 的「数据故事卡与概念卡同源」场景在 base-ref 已存在，本计划以测试守护，不重复打补丁。
- 九维度单一真相源：按 `EVALUATION_DIMENSIONS` 的 id、名称与顺序渲染，禁止本地维度常量；`DIMENSION_BY_ID` 仅用于按 `dimId` 查找。缺失分保留 `null` → 渲染「—」，绝不补零。
- 草稿严格隔离：查询层只调用现有 `publishedOnly()` 系列函数；`lib/sample-preview.ts` 纯静态常量不导入数据库模块；显式 `preview: boolean` 驱动 `PreviewBadge`（「示例预览 · 非真实评测结论」+ `/about` 链接）；示例助手使用中性虚构名，不读取或复刻 6 份草稿档案标题与 54 条 demo 评分，示例位不进入 sitemap 与官方评分聚合。
- 不发布任何草稿，不改 `EVALUATION_DIMENSIONS` 口径，不改现有路由、`generateMetadata`、`notFound()`、`parseCompareIds` 语义与首页数据概览带 `9 / publishedCount / 4` 动态口径。
- 可访问性与响应式：SVG 附 `<title>`/`<desc>` 与数值列表等价物；矩阵首列 sticky、其余 `overflow-x-auto`；节点热区 ≥ 44px；375px 无横向溢出、1280px 多列栅格；整卡热区沿用 `EditorialCard` 的 `relative` + `after:absolute after:inset-0`。
- 每个任务按 TDD 先红后绿，含失败测试命令、最小实现、全量验证命令与 git 提交建议；用户已裁决以 Comet SDD 与各 Task Step 5 为准：每个任务完成后**本地提交（不推送远端）**，提交文案按 Step 5 执行。

## File Structure（本次变更）

| 路径 | 职责 |
|---|---|
| `lib/visual-data.ts` | 新增：`VisualSeries` / `VisualRow` / `ScoreBand`、`scoreBand()`、`buildVisualData()`、从 `tailwind.config.ts` 读取的色板常量 |
| `lib/sample-preview.ts` | 新增：纯静态示例序列常量（无 db 导入），九维度齐全，中性虚构名 |
| `lib/visual-channel.ts` | 新增：真实/示例通道选择 `selectVisualChannel()`，显式产出 `preview: boolean` |
| `components/visuals/preview-badge.tsx` | 新增：共享「示例预览 · 非真实评测结论」徽标 + `/about` 链接 |
| `components/visuals/dimension-radar.tsx` | 新增：九维度 SVG 雷达（0–100 归一半径，1–4 序列叠加）+ `<title>`/`<desc>` + 数值列表 |
| `components/visuals/score-matrix.tsx` | 新增：语义 `<table>` 对比矩阵，色阶 + 每行最优文字 + 数值文本 + sticky 首列 |
| `components/visuals/ranking-card.tsx` | 新增：按平均分降序榜单卡（名次、均分、最优维度） |
| `components/visuals/dimension-map.tsx` | 新增：中心「购物助手评测」放射九维度 SVG 图谱 + `/wiki?dimension=` 热区 |
| `components/visuals/data-story-card.tsx` | 新增：`CoverArt` 封面 + 数据指标 + 摘要 + 分类色带的图文叙事卡 |
| `components/content/compare-table.tsx` | 改：改为委托 `ScoreMatrix` 的包装组件，保留演示数据提示 |
| `app/compare/page.tsx` | 改：接入 `selectVisualChannel` + `ScoreMatrix` 示例预览与 `/assistants` 引导 |
| `app/page.tsx`、`components/home/editorial-home.tsx` | 改：加载已发布助手评分并插入「评测洞察」主区（雷达 + 榜单 + 3 张数据故事卡） |
| `app/methodology/page.tsx`、`components/content/concept-section.tsx` | 改：口径列表前加 `DimensionMap`；概念卡升级为与数据故事卡同源的封面与色带 |
| `app/assistants/page.tsx`、`app/assistants/[slug]/page.tsx` | 改：档案库接入雷达/榜单；详情页有真实已发布评分时显示雷达 |
| `components/content/assistant-card.tsx`、`score-card.tsx`、`evidence-card.tsx` | 改：从旧 `slate` 收敛到编辑部 token，保留全部可见语义 |
| `tests/lib/visual-data.test.ts`、`tests/lib/sample-preview.test.ts`、`tests/lib/visual-channel.test.ts`、`tests/lib/draft-isolation.test.ts` | 新增：分档边界、归一化、最优项并列、示例常量、通道切换、草稿隔离 |
| `tests/components/preview-badge.test.tsx`、`dimension-radar.test.tsx`、`score-matrix.test.tsx`、`ranking-card.test.tsx`、`dimension-map.test.tsx`、`data-story-card.test.tsx`、`visual-components.test.tsx` | 新增：组件可访问性、数值等价物、色阶、徽标、响应式与 token 守护 |

archived-with: 2026-12-27-multimodal-evaluation-displays
---

### Task 1: 视图模型、预览徽标与九维度雷达（对应 tasks.md 1.1）

**Files:**
- Create: `lib/visual-data.ts`
- Create: `components/visuals/preview-badge.tsx`
- Create: `components/visuals/dimension-radar.tsx`
- Test: `tests/lib/visual-data.test.ts`
- Test: `tests/components/dimension-radar.test.tsx`

**Interfaces:**
- Consumes: `EVALUATION_DIMENSIONS`、`DIMENSION_BY_ID`（`@/lib/evaluation-dimensions`）；`tailwind.config.ts` 的 `theme.extend.colors`。
- Produces: `VisualSeries { label: string; scores: Record<string, number | null> }`、`ScoreBand = 'low' | 'mid' | 'high' | 'excellent'`、`VisualRow { dimId: string; name: string; order: number; values: (number | null)[]; bands: (ScoreBand | null)[]; bestIndices: number[] }`、`VisualData { preview: boolean; series: VisualSeries[]; rows: VisualRow[]; averages: (number | undefined)[] }`、`scoreBand(score: number): ScoreBand`、`buildVisualData(series: VisualSeries[], options: { preview: boolean }): VisualData`、`PREVIEW_LABEL`、`PreviewBadge`、`DimensionRadar({ series, title, preview })`。后续全部任务复用这些签名。

- [x] **Step 1: 写失败测试**

```ts
// tests/lib/visual-data.test.ts
import { describe, expect, it } from 'vitest'
import tailwindConfig from '@/tailwind.config'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { buildVisualData, scoreBand, BAND_COLORS, SERIES_COLORS } from '@/lib/visual-data'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)

function series(label: string, values: (number | null)[]): VisualSeries {
  return { label, scores: Object.fromEntries(ids.map((id, i) => [id, values[i] ?? null])) }
}

describe('视觉数据视图模型', () => {
  it('分档边界 59/60/74/75/89/90 严格按 0–100 口径', () => {
    expect(scoreBand(59)).toBe('low')
    expect(scoreBand(60)).toBe('mid')
    expect(scoreBand(74)).toBe('mid')
    expect(scoreBand(75)).toBe('high')
    expect(scoreBand(89)).toBe('high')
    expect(scoreBand(90)).toBe('excellent')
  })

  it('色板仅来自 tailwind.config.ts 的 theme.extend', () => {
    const { brand } = tailwindConfig.theme.extend.colors
    expect(SERIES_COLORS).toEqual([brand.indigo, brand.teal, brand.amber, brand.coral])
    expect(BAND_COLORS).toEqual({
      low: brand.coral,
      mid: brand.amber,
      high: brand.indigo,
      excellent: brand.teal,
    })
  })

  it('按九维度顺序生成行，缺失分保留 null，最优项支持并列', () => {
    const a = series('甲', [58, 70, 80, 90, null, 60, 74, 75, 89])
    const b = series('乙', [58, 72, 80, 88, 85, null, 74, 75, 89])
    const data = buildVisualData([a, b], { preview: true })

    expect(data.preview).toBe(true)
    expect(data.rows).toHaveLength(9)
    expect(data.rows.map((r) => r.dimId)).toEqual(ids)
    expect(data.rows.map((r) => r.name)).toEqual(EVALUATION_DIMENSIONS.map((d) => d.name))
    expect(data.rows[0].values).toEqual([58, 58])
    expect(data.rows[0].bestIndices).toEqual([0, 1])
    expect(data.rows[4].values).toEqual([null, 85])
    expect(data.rows[4].bands).toEqual([null, 'high'])
    expect(data.rows[3].bestIndices).toEqual([0])
  })

  it('平均分忽略 null 且无有效分时为 undefined', () => {
    const a = series('甲', [60, 80, null, null, null, null, null, null, null])
    const b = series('乙', [null, null, null, null, null, null, null, null, null])
    expect(buildVisualData([a, b], { preview: false }).averages).toEqual([70, undefined])
  })

  it('越界分数归一化为 null，不补零', () => {
    const a = series('甲', [-1, 101, 72.6, null, null, null, null, null, null])
    expect(buildVisualData([a], { preview: false }).rows[0].values).toEqual([null])
    expect(buildVisualData([a], { preview: false }).rows[1].values).toEqual([null])
    expect(buildVisualData([a], { preview: false }).rows[2].values).toEqual([73])
  })
})
```

```tsx
// tests/components/dimension-radar.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id, i) => [id, 60 + i * 3])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? null : 90])) },
]

describe('DimensionRadar 九维度雷达', () => {
  it('输出 SVG 标题与描述，并提供九维度数值列表等价物', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="九维度雷达示例" preview={false} />,
    )
    expect(html).toContain('<svg')
    expect(html).toContain('<title>九维度雷达示例</title>')
    expect(html).toContain('<desc>')
    expect(html).toContain('示例甲')
    expect(html).toContain('示例乙')
    expect(html).toContain('—')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('preview=true 时强制显示示例预览徽标并链接 /about', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="示例雷达" preview />,
    )
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })

  it('preview=false 时不显示示例预览徽标', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar series={series} title="真实雷达" preview={false} />,
    )
    expect(html).not.toContain(PREVIEW_LABEL)
  })

  it('源码不含字面色值与 use client，颜色来自 tailwind 配置', () => {
    const src = readFileSync('components/visuals/dimension-radar.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('tailwind.config')
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/lib/visual-data.test.ts tests/components/dimension-radar.test.tsx`
Expected: FAIL，出现 `Failed to resolve import "@/lib/visual-data"` 与 `Failed to resolve import "@/components/visuals/dimension-radar"`。

- [x] **Step 3: 最小实现**

```ts
// lib/visual-data.ts
import tailwindConfig from '../tailwind.config'
import { EVALUATION_DIMENSIONS } from './evaluation-dimensions'

export interface VisualSeries {
  label: string
  scores: Record<string, number | null>
}

export type ScoreBand = 'low' | 'mid' | 'high' | 'excellent'

export interface VisualRow {
  dimId: string
  name: string
  order: number
  values: (number | null)[]
  bands: (ScoreBand | null)[]
  bestIndices: number[]
}

export interface VisualData {
  preview: boolean
  series: VisualSeries[]
  rows: VisualRow[]
  averages: (number | undefined)[]
}

const { brand } = tailwindConfig.theme.extend.colors

export const SERIES_COLORS: readonly [string, string, string, string] = [
  brand.indigo,
  brand.teal,
  brand.amber,
  brand.coral,
]

export const BAND_COLORS: Record<ScoreBand, string> = {
  low: brand.coral,
  mid: brand.amber,
  high: brand.indigo,
  excellent: brand.teal,
}

export const BAND_STYLE: Record<ScoreBand, { text: string; bg: string }> = {
  low: { text: 'text-brand-coral', bg: 'bg-brand-coral/10' },
  mid: { text: 'text-brand-amber', bg: 'bg-brand-amber/10' },
  high: { text: 'text-brand-indigo', bg: 'bg-brand-indigo/10' },
  excellent: { text: 'text-brand-teal', bg: 'bg-brand-teal/10' },
}

/** 0–100 分档：<60 珊瑚 / 60–74 琥珀 / 75–89 靛蓝 / ≥90 青绿。 */
export function scoreBand(score: number): ScoreBand {
  if (score < 60) return 'low'
  if (score < 75) return 'mid'
  if (score < 90) return 'high'
  return 'excellent'
}

/** 将外部分值归一化为 0–100 整数；越界或非有限值视为缺失，绝不补零。 */
function normalizeScore(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) return null
  return Math.round(value)
}

/** 从查询行或示例常量构建统一视图模型，按九维度真相源输出行、色阶与每行最优项。 */
export function buildVisualData(
  series: VisualSeries[],
  { preview }: { preview: boolean },
): VisualData {
  const valuesBySeries = series.map((s) =>
    EVALUATION_DIMENSIONS.map((dim) => normalizeScore(s.scores[dim.id])),
  )

  const rows: VisualRow[] = EVALUATION_DIMENSIONS.map((dim, order) => {
    const values = valuesBySeries.map((row) => row[order])
    const bands = values.map((v) => (v == null ? null : scoreBand(v)))
    const valid = values.filter((v): v is number => v != null)
    const max = valid.length > 0 ? Math.max(...valid) : null
    const bestIndices = max == null
      ? []
      : values.flatMap((v, i) => (v === max ? [i] : []))
    return { dimId: dim.id, name: dim.name, order, values, bands, bestIndices }
  })

  const averages = valuesBySeries.map((row) => {
    const valid = row.filter((v): v is number => v != null)
    return valid.length === 0
      ? undefined
      : Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length)
  })

  return { preview, series, rows, averages }
}
```

```tsx
// components/visuals/preview-badge.tsx
import Link from 'next/link'

export const PREVIEW_LABEL = '示例预览 · 非真实评测结论'

/** 所有示例位强制渲染的显著标注，链接到 /about 数据说明。 */
export function PreviewBadge() {
  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-pill border border-brand-amber bg-surface-subtle px-3 py-1 text-xs font-semibold text-brand-amber">
      <span>{PREVIEW_LABEL}</span>
      <Link href="/about" className="inline-flex min-h-11 items-center underline hover:text-brand-ink focus-ring">
        查看数据说明
      </Link>
    </div>
  )
}
```

```tsx
// components/visuals/dimension-radar.tsx
import type { JSX } from 'react'
import tailwindConfig from '../../tailwind.config'
import { buildVisualData, SERIES_COLORS, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface DimensionRadarProps {
  series: VisualSeries[]
  title: string
  preview: boolean
}

const { ink } = tailwindConfig.theme.extend.colors
const CX = 240
const CY = 210
const RADIUS = 145
const LABEL_RADIUS = 178

function pointAt(index: number, total: number, ratio: number): [number, number] {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / total
  return [CX + RADIUS * ratio * Math.cos(angle), CY + RADIUS * ratio * Math.sin(angle)]
}

/** 九维度 SVG 雷达（0–100 归一半径，最多 4 序列叠加），附数值列表等价物。 */
export function DimensionRadar({ series, title, preview }: DimensionRadarProps): JSX.Element {
  const data = buildVisualData(series, { preview })
  const shown = data.series.slice(0, 4)
  const total = data.rows.length
  const desc = data.rows
    .map((row) => `${row.name}：${row.values.map((v, i) => `${shown[i]?.label ?? ''} ${v ?? '—'}`).join('，')}`)
    .join('；')

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      {preview ? <PreviewBadge /> : null}
      <h3 className="mt-3 text-section font-semibold text-ink-primary">{title}</h3>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <svg role="img" aria-label={title} viewBox="0 0 480 440" className="w-full max-w-md">
          <title>{title}</title>
          <desc>{desc}</desc>
          {[0.25, 0.5, 0.75, 1].map((ratio) => (
            <polygon
              key={ratio}
              fill="none"
              stroke={ink.muted}
              strokeOpacity="0.35"
              points={data.rows.map((_, i) => pointAt(i, total, ratio).join(',')).join(' ')}
            />
          ))}
          {data.rows.map((row, i) => {
            const [x, y] = pointAt(i, total, 1)
            const [lx, ly] = pointAt(i, total, LABEL_RADIUS / RADIUS)
            return (
              <g key={row.dimId}>
                <line x1={CX} y1={CY} x2={x} y2={y} stroke={ink.muted} strokeOpacity="0.35" />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="11"
                  fill={ink.secondary}
                >
                  {row.name}
                </text>
              </g>
            )
          })}
          {shown.map((s, si) => {
            const points = data.rows
              .map((row, i) => {
                const v = row.values[si]
                return pointAt(i, total, v == null ? 0 : v / 100).join(',')
              })
              .join(' ')
            return (
              <polygon
                key={s.label}
                points={points}
                fill={SERIES_COLORS[si]}
                fillOpacity="0.16"
                stroke={SERIES_COLORS[si]}
                strokeWidth="2.5"
              />
            )
          })}
        </svg>
        <div className="space-y-4">
          <ul className="flex flex-wrap gap-3">
            {shown.map((s, si) => (
              <li key={s.label} className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                <span
                  className="inline-block h-3 w-3 rounded-pill"
                  style={{ backgroundColor: SERIES_COLORS[si] }}
                />
                {s.label}
              </li>
            ))}
          </ul>
          <ul className="divide-y divide-surface-border text-sm">
            {data.rows.map((row) => (
              <li key={row.dimId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-ink-primary">{row.name}</span>
                <span className="text-ink-secondary">
                  {shown.map((s, si) => `${s.label} ${row.values[si] ?? '—'}`).join(' / ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/lib/visual-data.test.ts tests/components/dimension-radar.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 两个新测试文件全绿；`npm test` 全量绿（基线 20 文件 / 125 项 + 本次新增）；`typecheck`、`lint`、`build` 均退出码 0。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add lib/visual-data.ts components/visuals/preview-badge.tsx components/visuals/dimension-radar.tsx tests/lib/visual-data.test.ts tests/components/dimension-radar.test.tsx
git commit -m "feat: 新增九维度视图模型、示例预览徽标与 SVG 雷达"
```

### Task 2: 色阶对比矩阵（对应 tasks.md 1.2）

**Files:**
- Create: `components/visuals/score-matrix.tsx`
- Test: `tests/components/score-matrix.test.tsx`

**Interfaces:**
- Consumes: `buildVisualData`、`BAND_STYLE`、`VisualSeries`（`@/lib/visual-data`）、`PreviewBadge`（`@/components/visuals/preview-badge`）、`EVALUATION_DIMENSIONS` 顺序。
- Produces: `ScoreMatrix({ series, preview }: { series: VisualSeries[]; preview: boolean })`，供 Task 8 的 `CompareTable` 与首页/示例预览复用。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/score-matrix.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 59 : i === 1 ? 60 : i === 2 ? 74 : i === 3 ? 75 : i === 4 ? 89 : i === 5 ? 90 : null])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 59 : 88])) },
]

describe('ScoreMatrix 对比矩阵', () => {
  it('语义表格按九维度顺序输出，色阶之外始终有数值文本与 — 空态', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html).toContain('<table')
    expect(html).toContain('scope="row"')
    expect(html).toContain('>59<')
    expect(html).toContain('>60<')
    expect(html).toContain('>74<')
    expect(html).toContain('>75<')
    expect(html).toContain('>89<')
    expect(html).toContain('>90<')
    expect(html).toContain('—')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[8].name),
    )
    expect(html).toContain('text-brand-coral')
    expect(html).toContain('text-brand-amber')
    expect(html).toContain('text-brand-indigo')
    expect(html).toContain('text-brand-teal')
  })

  it('每行最优项给出文字标记，并列时两列都标记', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html.match(/最优/g)?.length).toBeGreaterThanOrEqual(9)
  })

  it('移动端首列 sticky 且其余列可横向滚动', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview={false} />)
    expect(html).toContain('overflow-x-auto')
    expect(html).toContain('sticky left-0')
    expect(html).toContain('min-w-[640px]')
  })

  it('preview=true 显示示例预览徽标与 /about 链接', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={series} preview />)
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })

  it('源码无字面色值与 use client', () => {
    const src = readFileSync('components/visuals/score-matrix.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/score-matrix.test.tsx`
Expected: FAIL，出现 `Failed to resolve import "@/components/visuals/score-matrix"`。

- [x] **Step 3: 最小实现**

```tsx
// components/visuals/score-matrix.tsx
import type { JSX } from 'react'
import { BAND_STYLE, buildVisualData, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface ScoreMatrixProps {
  series: VisualSeries[]
  preview: boolean
}

/** 语义对比矩阵：色阶分档 + 每行最优文字标记 + 始终输出数值文本。 */
export function ScoreMatrix({ series, preview }: ScoreMatrixProps): JSX.Element {
  const data = buildVisualData(series, { preview })

  return (
    <div className="overflow-x-auto rounded-card border border-surface-border bg-surface-card shadow-card">
      {preview ? (
        <div className="border-b border-surface-border bg-surface-subtle px-4 py-3">
          <PreviewBadge />
        </div>
      ) : null}
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-surface-border bg-surface-subtle">
            <th scope="col" className="sticky left-0 z-10 min-w-[150px] bg-surface-subtle px-4 py-3 text-left font-semibold text-ink-primary">
              评测维度
            </th>
            {data.series.map((s) => (
              <th key={s.label} scope="col" className="min-w-[120px] px-4 py-3 text-left font-semibold text-ink-primary">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.dimId} className="border-b border-surface-border last:border-b-0">
              <th scope="row" className="sticky left-0 z-10 bg-surface-card px-4 py-3 text-left font-medium text-ink-primary">
                {row.name}
              </th>
              {row.values.map((value, i) => {
                const band = row.bands[i]
                const best = row.bestIndices.includes(i)
                return (
                  <td key={data.series[i].label} className={`px-4 py-3 ${band ? BAND_STYLE[band].bg : ''}`}>
                    <span className={`font-semibold ${band ? BAND_STYLE[band].text : 'text-ink-muted'}`}>
                      {value ?? '—'}
                    </span>
                    {best ? (
                      <span className="ml-2 rounded-pill bg-brand-ink px-2 py-0.5 text-xs font-medium text-ink-inverse">
                        最优
                      </span>
                    ) : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/score-matrix.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add components/visuals/score-matrix.tsx tests/components/score-matrix.test.tsx
git commit -m "feat: 新增带色阶与最优项标注的响应式对比矩阵"
```

archived-with: 2026-12-27-multimodal-evaluation-displays
---

### Task 3: 榜单卡片与九维度关系图谱（对应 tasks.md 1.3）

**Files:**
- Create: `components/visuals/ranking-card.tsx`
- Create: `components/visuals/dimension-map.tsx`
- Test: `tests/components/ranking-card.test.tsx`
- Test: `tests/components/dimension-map.test.tsx`

**Interfaces:**
- Consumes: `buildVisualData`、`VisualSeries`、`BAND_COLORS`（`@/lib/visual-data`）、`EVALUATION_DIMENSIONS`（`@/lib/evaluation-dimensions`）、`coverToneForIndex`（`@/components/visuals/cover-art`）、`tailwind.config.ts` 色板、`PreviewBadge`。
- Produces: `RankingCard({ series, preview })`、`DimensionMap()`。后续首页、对比页与方法论页直接引用。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/ranking-card.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RankingCard } from '@/components/visuals/ranking-card'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const series: VisualSeries[] = [
  { label: '示例甲', scores: Object.fromEntries(ids.map((id) => [id, 70])) },
  { label: '示例乙', scores: Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 95 : 80])) },
]

describe('RankingCard 榜单卡', () => {
  it('按平均分降序显示名次、均分与最优维度文本', () => {
    const html = renderToStaticMarkup(<RankingCard series={series} preview={false} />)
    expect(html).toContain('第 1 名')
    expect(html).toContain('第 2 名')
    expect(html).toContain('82')
    expect(html).toContain('70')
    expect(html).toContain(EVALUATION_DIMENSIONS[0].name)
    expect(html.indexOf('示例乙')).toBeLessThan(html.indexOf('示例甲'))
  })

  it('preview=true 显示示例预览徽标与 /about 链接', () => {
    const html = renderToStaticMarkup(<RankingCard series={series} preview />)
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
  })
})
```

```tsx
// tests/components/dimension-map.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

describe('DimensionMap 维度关系图谱', () => {
  it('SVG 提供标题与描述以及九维度文本列表', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    expect(html).toContain('<svg')
    expect(html).toContain('<title>')
    expect(html).toContain('<desc>')
    expect(html).toContain('购物助手评测')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html.indexOf(EVALUATION_DIMENSIONS[0].name)).toBeLessThan(
      html.indexOf(EVALUATION_DIMENSIONS[1].name),
    )
  })

  it('每个维度节点链接到 /wiki?dimension=<id> 且热区 ≥ 44px', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    for (const dim of EVALUATION_DIMENSIONS) {
      expect(html).toContain(`href="/wiki?dimension=${dim.id}"`)
    }
    expect(html.match(/width="44"/g)?.length).toBe(9)
    expect(html.match(/height="44"/g)?.length).toBe(9)
  })

  it('源码无字面色值与 use client', () => {
    const src = readFileSync('components/visuals/dimension-map.tsx', 'utf8')
    expect(src).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    expect(src).not.toContain("'use client'")
    expect(src).toContain('tailwind.config')
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/ranking-card.test.tsx tests/components/dimension-map.test.tsx`
Expected: FAIL，出现 `Failed to resolve import "@/components/visuals/ranking-card"` 与 `Failed to resolve import "@/components/visuals/dimension-map"`。

- [x] **Step 3: 最小实现**

```tsx
// components/visuals/ranking-card.tsx
import type { JSX } from 'react'
import { buildVisualData, type VisualSeries } from '@/lib/visual-data'
import { PreviewBadge } from './preview-badge'

export interface RankingCardProps {
  series: VisualSeries[]
  preview: boolean
}

/** 按 0–100 平均分降序的榜单卡，附最优维度文字等价物。 */
export function RankingCard({ series, preview }: RankingCardProps): JSX.Element {
  const data = buildVisualData(series, { preview })
  const ranked = data.series
    .map((s, i) => {
      const dimScores = data.rows.map((row) => ({ name: row.name, value: row.values[i] }))
      const valid = dimScores.filter((d): d is { name: string; value: number } => d.value != null)
      const best = valid.reduce<{ name: string; value: number } | null>(
        (acc, cur) => (acc == null || cur.value > acc.value ? cur : acc),
        null,
      )
      return { label: s.label, average: data.averages[i], best }
    })
    .sort((a, b) => {
      if (a.average == null) return 1
      if (b.average == null) return -1
      return b.average - a.average || a.label.localeCompare(b.label, 'zh')
    })

  return (
    <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      {preview ? <PreviewBadge /> : null}
      <h3 className="mt-3 text-section font-semibold text-ink-primary">综合分榜单</h3>
      <ol className="mt-4 divide-y divide-surface-border">
        {ranked.map((item, index) => (
          <li key={item.label} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
            <div className="flex items-center gap-3">
              <span className="flex h-8 min-w-8 items-center justify-center rounded-pill bg-brand-ink px-2 text-xs font-semibold text-ink-inverse">
                第 {index + 1} 名
              </span>
              <span className="font-semibold text-ink-primary">{item.label}</span>
            </div>
            <div className="text-right text-xs text-ink-secondary">
              <p className="text-base font-semibold text-brand-indigo">
                均分 {item.average ?? '—'}
              </p>
              <p>最优维度：{item.best ? `${item.best.name} ${item.best.value}` : '—'}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
```

```tsx
// components/visuals/dimension-map.tsx
import type { JSX } from 'react'
import tailwindConfig from '../../tailwind.config'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { coverToneForIndex, type CoverTone } from './cover-art'

const { brand, ink } = tailwindConfig.theme.extend.colors

const TONE_COLOR: Record<CoverTone, string> = {
  indigo: brand.indigo,
  teal: brand.teal,
  amber: brand.amber,
  coral: brand.coral,
  ink: brand.ink,
}

const CX = 300
const CY = 230
const RADIUS_X = 210
const RADIUS_Y = 155

function position(index: number, total: number): [number, number] {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / total
  return [CX + RADIUS_X * Math.cos(angle), CY + RADIUS_Y * Math.sin(angle)]
}

/** 中心「购物助手评测」放射至九维度的 SVG 关系图谱，节点链接到对应维度筛选。 */
export function DimensionMap(): JSX.Element {
  const total = EVALUATION_DIMENSIONS.length
  const desc = `购物助手评测包含以下九个维度：${EVALUATION_DIMENSIONS.map((d) => d.name).join('、')}`

  return (
    <section className="rounded-panel border border-surface-border bg-surface-card p-5 shadow-card">
      <h2 className="text-section font-semibold text-ink-primary">九维度关系图谱</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <svg role="img" aria-label="九维度关系图谱" viewBox="0 0 600 460" className="w-full">
          <title>购物助手评测九维度关系图谱</title>
          <desc>{desc}</desc>
          {EVALUATION_DIMENSIONS.map((dim, i) => {
            const [x, y] = position(i, total)
            const color = TONE_COLOR[coverToneForIndex(i)]
            return (
              <g key={dim.id}>
                <line x1={CX} y1={CY} x2={x} y2={y} stroke={color} strokeOpacity="0.45" strokeWidth="2" />
                <a href={`/wiki?dimension=${dim.id}`} aria-label={dim.name}>
                  <rect x={x - 22} y={y - 22} width="44" height="44" rx="12" fill={color} />
                  <text
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                    fill={ink.inverse}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </text>
                </a>
              </g>
            )
          })}
          <circle cx={CX} cy={CY} r="62" fill={brand.inkDeep} />
          <text x={CX} y={CY} textAnchor="middle" dominantBaseline="middle" fontSize="14" fill={ink.inverse}>
            购物助手评测
          </text>
        </svg>
        <ol className="space-y-2 text-sm">
          {EVALUATION_DIMENSIONS.map((dim, i) => (
            <li key={dim.id} className="flex items-center gap-3 border-b border-surface-border pb-2 last:border-b-0">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-pill"
                style={{ backgroundColor: TONE_COLOR[coverToneForIndex(i)] }}
              />
              <a href={`/wiki?dimension=${dim.id}`} className="inline-flex min-h-11 items-center font-medium text-ink-primary hover:text-brand-indigo hover:underline focus-ring">
                {dim.name}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/ranking-card.test.tsx tests/components/dimension-map.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add components/visuals/ranking-card.tsx components/visuals/dimension-map.tsx tests/components/ranking-card.test.tsx tests/components/dimension-map.test.tsx
git commit -m "feat: 新增综合分榜单卡与九维度关系图谱"
```

### Task 4: 图文数据故事卡（对应 tasks.md 1.4）

**Files:**
- Create: `components/visuals/data-story-card.tsx`
- Test: `tests/components/data-story-card.test.tsx`

**Interfaces:**
- Consumes: `CoverArt`、`coverToneForIndex`、`type CoverTone`（`@/components/visuals/cover-art`）、`EditorialCard` 的类名约定（`relative`、`after:absolute after:inset-0`、`text-ink-inverse`、`bg-surface-card`、`rounded-card`、`border-surface-border`、`shadow-card`）。
- Produces: `DataStoryCard({ href, title, summary, category, metric, seed, tone })`，供 Task 9 首页「评测洞察」使用，与 `ConceptSection` 约定同源视觉。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/data-story-card.test.tsx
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
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/data-story-card.test.tsx`
Expected: FAIL，出现 `Failed to resolve import "@/components/visuals/data-story-card"`。

- [x] **Step 3: 最小实现**

```tsx
// components/visuals/data-story-card.tsx
import type { JSX } from 'react'
import Link from 'next/link'
import { CoverArt, type CoverTone } from './cover-art'

export interface DataStoryCardProps {
  href: string
  title: string
  summary?: string | null
  category: string
  metric: string
  seed: string
  tone?: CoverTone
}

const BAND_TONE: Record<CoverTone, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

/** 图文数据故事卡：与 EditorialCard 共用封面、分类色带与整卡热区，另附数据指标。 */
export function DataStoryCard({
  href,
  title,
  summary,
  category,
  metric,
  seed,
  tone = 'indigo',
}: DataStoryCardProps): JSX.Element {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift">
      <div className="relative h-40 w-full overflow-hidden sm:h-44">
        <CoverArt seed={seed} tone={tone} label={`${category}封面：${title}`} />
        <span className={`absolute bottom-0 left-0 inline-flex min-h-8 items-center px-3 text-xs font-semibold text-ink-inverse ${BAND_TONE[tone]}`}>
          {category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="inline-flex self-start rounded-pill bg-surface-subtle px-3 py-1 text-xs font-semibold text-brand-ink">
          {metric}
        </p>
        <h3 className="mt-3 text-base font-semibold leading-snug text-ink-primary">
          <Link href={href} className="focus-ring hover:text-brand-indigo hover:underline after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {summary ? (
          <p className="mt-2 line-clamp-3 text-body-sm text-ink-secondary">{summary}</p>
        ) : null}
      </div>
    </article>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/data-story-card.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add components/visuals/data-story-card.tsx tests/components/data-story-card.test.tsx
git commit -m "feat: 新增与概念卡同源的图文数据故事卡"
```

archived-with: 2026-12-27-multimodal-evaluation-displays
---

### Task 5: 静态示例预览数据（对应 tasks.md 2.1）

**Files:**
- Create: `lib/sample-preview.ts`
- Test: `tests/lib/sample-preview.test.ts`

**Interfaces:**
- Consumes: `type VisualSeries`（`@/lib/visual-data`，仅类型导入）、`EVALUATION_DIMENSIONS`（纯常量，无数据库依赖）。
- Produces: `SAMPLE_PREVIEW_SERIES: readonly VisualSeries[]`（3 个中性虚构序列，九维度齐全，0–100 分，覆盖四个色阶；不写入任何内容表，不在 sitemap、官方评分聚合中出现）。

- [x] **Step 1: 写失败测试**

```ts
// tests/lib/sample-preview.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'

describe('示例预览静态常量', () => {
  it('九维度齐全且分值在 0–100，覆盖四个色阶', () => {
    const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
    expect(SAMPLE_PREVIEW_SERIES.length).toBeGreaterThanOrEqual(2)
    expect(SAMPLE_PREVIEW_SERIES.length).toBeLessThanOrEqual(4)
    const allScores = SAMPLE_PREVIEW_SERIES.flatMap((s) => Object.values(s.scores))
    for (const s of SAMPLE_PREVIEW_SERIES) {
      expect(Object.keys(s.scores)).toEqual(ids)
    }
    for (const v of allScores) {
      expect(v).not.toBeNull()
      expect(v!).toBeGreaterThanOrEqual(0)
      expect(v!).toBeLessThanOrEqual(100)
    }
    expect(allScores.some((v) => v! < 60)).toBe(true)
    expect(allScores.some((v) => v! >= 60 && v! < 75)).toBe(true)
    expect(allScores.some((v) => v! >= 75 && v! < 90)).toBe(true)
    expect(allScores.some((v) => v! >= 90)).toBe(true)
  })

  it('使用中性虚构名，不含任何草稿助手标题或演示文章标题', () => {
    const labels = SAMPLE_PREVIEW_SERIES.map((s) => s.label).join('|')
    const draftTitles = [...SEED_ASSISTANTS.map((a) => a.title), ...SEED_REVIEWS.map((r) => r.title)]
    for (const title of draftTitles) expect(labels).not.toContain(title)
    expect(labels).toContain('示例助手')
  })

  it('纯静态常量，不导入数据库或查询模块，也不导出可写集合', () => {
    const src = readFileSync('lib/sample-preview.ts', 'utf8')
    expect(src).not.toMatch(/from ['"]\.\/?db|@\/lib\/db|@\/lib\/queries|seed-data/)
    expect(src).toContain('Object.freeze')
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/lib/sample-preview.test.ts`
Expected: FAIL，出现 `Failed to resolve import "@/lib/sample-preview"`。

- [x] **Step 3: 最小实现**

```ts
// lib/sample-preview.ts
import type { VisualSeries } from './visual-data'

/**
 * 纯静态示例预览数据：仅在已发布助手不足 2 个时用于版式预览。
 * 不导入任何数据库模块、不写入内容表、不进入 sitemap 与官方评分聚合。
 * 使用中性虚构名与固定分值，绝不读取或复刻草稿档案标题与 demo 评分。
 */
export const SAMPLE_PREVIEW_SERIES: readonly VisualSeries[] = Object.freeze([
  Object.freeze({
    label: '示例助手·甲',
    scores: Object.freeze({
      'requirement-clarification': 58,
      'product-retrieval-accuracy': 72,
      'price-and-discount-calculation': 84,
      'timeliness-and-inventory-authenticity': 66,
      'decision-quality': 78,
      'safety-and-compliance': 92,
      'multi-turn-and-personalization': 71,
      'task-completion': 63,
      'citation-traceability': 88,
    }),
  }),
  Object.freeze({
    label: '示例助手·乙',
    scores: Object.freeze({
      'requirement-clarification': 76,
      'product-retrieval-accuracy': 91,
      'price-and-discount-calculation': 68,
      'timeliness-and-inventory-authenticity': 82,
      'decision-quality': 94,
      'safety-and-compliance': 74,
      'multi-turn-and-personalization': 86,
      'task-completion': 79,
      'citation-traceability': 83,
    }),
  }),
  Object.freeze({
    label: '示例助手·丙',
    scores: Object.freeze({
      'requirement-clarification': 64,
      'product-retrieval-accuracy': 77,
      'price-and-discount-calculation': 93,
      'timeliness-and-inventory-authenticity': 59,
      'decision-quality': 70,
      'safety-and-compliance': 88,
      'multi-turn-and-personalization': 62,
      'task-completion': 90,
      'citation-traceability': 75,
    }),
  }),
])
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/lib/sample-preview.test.ts && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add lib/sample-preview.ts tests/lib/sample-preview.test.ts
git commit -m "feat: 新增与数据库完全隔离的静态示例预览数据"
```

archived-with: 2026-12-27-multimodal-evaluation-displays
---

### Task 6: 真实/示例通道选择与徽标门禁（对应 tasks.md 2.2）

**Files:**
- Create: `lib/visual-channel.ts`
- Create: `tests/lib/visual-channel.test.ts`
- Create: `tests/components/preview-badge.test.tsx`

**Interfaces:**
- Consumes: `SAMPLE_PREVIEW_SERIES`（`@/lib/sample-preview`）、`DIMENSION_BY_ID`（`@/lib/evaluation-dimensions`）、`PREVIEW_LABEL` 与 `PreviewBadge`（`@/components/visuals/preview-badge`）。
- Produces: `selectVisualChannel(assistants: ChannelAssistant[], scoresById: Record<string, ChannelScoreRow[]>): VisualChannel`，其中 `VisualChannel { preview: boolean; series: VisualSeries[] }`。`preview === true` 时 `series` 即 `SAMPLE_PREVIEW_SERIES`；`preview === false` 时 `series` 只含非 demo 的已发布助手真实分。**所有调用方必须把 `channel.preview` 显式传给可视化组件以驱动 `PreviewBadge`。**

- [x] **Step 1: 写失败测试**

```ts
// tests/lib/visual-channel.test.ts
import { describe, expect, it } from 'vitest'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { selectVisualChannel } from '@/lib/visual-channel'
import type { ChannelAssistant, ChannelScoreRow } from '@/lib/visual-channel'

const dimId = EVALUATION_DIMENSIONS[0].id
const published: ChannelAssistant[] = [
  { id: 'a1', label: '已发布助手甲', demo: false },
  { id: 'a2', label: '已发布助手乙', demo: false },
]
const realScores: Record<string, ChannelScoreRow[]> = {
  a1: [{ dimId, score: 82 }],
  a2: [{ dimId, score: 74 }],
}

describe('真实/示例通道选择', () => {
  it('已发布助手 ≥ 2 且存在非 demo 已发布评分时走真实通道', () => {
    const channel = selectVisualChannel(published, realScores)
    expect(channel.preview).toBe(false)
    expect(channel.series.map((s) => s.label)).toEqual(['已发布助手甲', '已发布助手乙'])
    expect(channel.series[0].scores[dimId]).toBe(82)
  })

  it('已发布助手不足 2 个时走示例通道', () => {
    const channel = selectVisualChannel([published[0]], { a1: realScores.a1 })
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
  })

  it('只有 demo 评分时走示例通道，不把 demo 分当真实结论', () => {
    const demoAssistants: ChannelAssistant[] = [
      { id: 'd1', label: '演示助手一', demo: true },
      { id: 'd2', label: '演示助手二', demo: true },
    ]
    const demoScores: Record<string, ChannelScoreRow[]> = {
      d1: [{ dimId, score: 77 }],
      d2: [{ dimId, score: 81 }],
    }
    const channel = selectVisualChannel(demoAssistants, demoScores)
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
  })

  it('真实通道排除 demo 助手的分数，缺失维度保留 null', () => {
    const mixed: ChannelAssistant[] = [...published, { id: 'd1', label: '演示助手一', demo: true }]
    const mixedScores = { ...realScores, d1: [{ dimId, score: 99 }] }
    const channel = selectVisualChannel(mixed, mixedScores)
    expect(channel.preview).toBe(false)
    expect(channel.series).toHaveLength(2)
    expect(channel.series[0].scores[EVALUATION_DIMENSIONS[1].id]).toBeNull()
  })
})
```

```tsx
// tests/components/preview-badge.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PREVIEW_LABEL, PreviewBadge } from '@/components/visuals/preview-badge'
import { buildSitemapEntries } from '@/lib/sitemap'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'

describe('示例预览徽标与 sitemap 隔离', () => {
  it('显示精确文案并链接 /about', () => {
    const html = renderToStaticMarkup(<PreviewBadge />)
    expect(html).toContain('示例预览 · 非真实评测结论')
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
    expect(html).toContain('text-brand-amber')
  })

  it('示例助手名不进入 sitemap 条目', () => {
    const entries = buildSitemapEntries([], 'https://totalk.ai')
    const serialized = JSON.stringify(entries)
    for (const s of SAMPLE_PREVIEW_SERIES) expect(serialized).not.toContain(s.label)
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/lib/visual-channel.test.ts tests/components/preview-badge.test.tsx`
Expected: FAIL，出现 `Failed to resolve import "@/lib/visual-channel"`。

- [x] **Step 3: 最小实现**

```ts
// lib/visual-channel.ts
import { DIMENSION_BY_ID } from './evaluation-dimensions'
import { SAMPLE_PREVIEW_SERIES } from './sample-preview'
import type { VisualSeries } from './visual-data'

export interface ChannelAssistant {
  id: string
  label: string
  demo?: boolean | null
}

export interface ChannelScoreRow {
  dimId: string | null
  score: number | null
}

export interface VisualChannel {
  preview: boolean
  series: VisualSeries[]
}

function validScore(row: ChannelScoreRow): boolean {
  return (
    row.dimId != null &&
    DIMENSION_BY_ID[row.dimId] != null &&
    typeof row.score === 'number' &&
    Number.isFinite(row.score) &&
    row.score >= 0 &&
    row.score <= 100
  )
}

/**
 * 通道判据：仅当已发布助手 ≥ 2 且存在非 demo 的已发布评分时走真实通道；
 * 否则返回强制带 PreviewBadge 的静态示例预览。调用方保证 assistants 来自 publishedOnly() 查询。
 */
export function selectVisualChannel(
  assistants: ChannelAssistant[],
  scoresById: Record<string, ChannelScoreRow[]>,
): VisualChannel {
  const realAssistants = assistants.filter((a) => a.demo !== true)
  const hasRealScore = realAssistants.some((a) => (scoresById[a.id] ?? []).some(validScore))

  if (realAssistants.length < 2 || !hasRealScore) {
    return { preview: true, series: [...SAMPLE_PREVIEW_SERIES] }
  }

  const series: VisualSeries[] = realAssistants.map((a) => {
    const scores: Record<string, number | null> = {}
    for (const dim of Object.keys(DIMENSION_BY_ID)) scores[dim] = null
    for (const row of scoresById[a.id] ?? []) {
      if (validScore(row)) scores[row.dimId!] = Math.round(row.score!)
    }
    return { label: a.label, scores }
  })

  return { preview: false, series }
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/lib/visual-channel.test.ts tests/components/preview-badge.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add lib/visual-channel.ts tests/lib/visual-channel.test.ts tests/components/preview-badge.test.tsx
git commit -m "feat: 新增真实/示例通道选择与示例预览徽标门禁"
```

### Task 7: 草稿隔离数据入口与发布后自动切换回归（对应 tasks.md 2.3）

**Files:**
- Create: `lib/visual-page-data.ts`
- Create: `tests/lib/draft-isolation.test.ts`

**Interfaces:**
- Consumes: `publishedOnly()` 系列查询函数（`listPublishedContent`、`listAssistantProfiles`、`getAssistantBySlug`、`getScoresForAssistant`、`getAllPublishedContent`）、`selectVisualChannel`、`SEED_ASSISTANTS`、`SEED_REVIEWS`、`EVALUATION_DIMENSIONS`。
- Produces: `loadPublishedVisualData(db: AppDb): Promise<PublishedVisualData>`，其中 `PublishedVisualData extends VisualChannel { publishedAssistants: AssistantProfileView[]; scoresById: Record<string, AssistantScoreView[]> }`。所有可视化页面统一通过它读取已发布数据，杜绝绕过 `publishedOnly()`；以内存 SQLite 库副本（6 份草稿助手档案 + 54 条 demo 评分 + 3 篇草稿文章）守护「草稿不可见 → 发布 2 个助手后自动切换真实通道」。

- [x] **Step 1: 写失败测试**

```ts
// tests/lib/draft-isolation.test.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import * as schema from '@/lib/db/schema'
import {
  getAllPublishedContent,
  getAssistantBySlug,
  getScoresForAssistant,
  listAssistantProfiles,
  listPublishedContent,
} from '@/lib/queries'
import { loadPublishedVisualData } from '@/lib/visual-page-data'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

// 与 tests/lib/queries.test.ts 相同的内存表结构，避免触碰仓库 data/*.db
const CREATE_TABLE = `
  CREATE TABLE content_items (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    published_at INTEGER, summary TEXT, tags TEXT, source TEXT, data_date INTEGER,
    ai_generated INTEGER, demo INTEGER
  );
  CREATE UNIQUE INDEX content_items_slug_unique ON content_items (slug);
  CREATE INDEX content_items_type_status_idx ON content_items (type, status);
  CREATE TABLE assistant_profiles (
    content_id TEXT PRIMARY KEY REFERENCES content_items(id),
    vendor TEXT, entry_url TEXT, capability TEXT, summary TEXT
  );
  CREATE TABLE assistant_scores (
    id TEXT PRIMARY KEY, assistant_id TEXT REFERENCES assistant_profiles(content_id),
    dim_id TEXT, score INTEGER, evidence TEXT
  );
  CREATE UNIQUE INDEX assistant_scores_assistant_dim_unique ON assistant_scores (assistant_id, dim_id);
`

function freshDraftDb() {
  const sqlite = new Database(':memory:')
  sqlite.exec(CREATE_TABLE)
  const db = drizzle(sqlite, { schema })
  db.insert(schema.contentItems).values(SEED_ASSISTANTS.map((a, i) => ({
    id: `a${i}`,
    type: 'assistant_profile' as const,
    slug: a.slug,
    title: a.title,
    status: 'draft' as const,
    createdAt: 1,
    updatedAt: 1,
    publishedAt: null,
    aiGenerated: a.aiGenerated,
    demo: a.demo,
  }))).run()
  db.insert(schema.contentItems).values(SEED_REVIEWS.map((r, i) => ({
    id: `r${i}`,
    type: 'review_article' as const,
    slug: r.slug,
    title: r.title,
    status: 'draft' as const,
    createdAt: 1,
    updatedAt: 1,
    publishedAt: null,
    aiGenerated: r.aiGenerated,
    demo: r.demo,
  }))).run()
  db.insert(schema.assistantProfiles).values(SEED_ASSISTANTS.map((a, i) => ({
    contentId: `a${i}`,
    vendor: a.vendor,
    entryUrl: a.entryUrl,
    capability: a.capability,
    summary: a.summary,
  }))).run()
  db.insert(schema.assistantScores).values(
    SEED_ASSISTANTS.flatMap((a, i) =>
      a.scores.map((s, si) => ({
        id: `s${i}-${si}`,
        assistantId: `a${i}`,
        dimId: s.dimId,
        score: s.score,
        evidence: s.evidence,
      })),
    ),
  ).run()
  return db
}

describe('草稿助手与 demo 评分严格隔离', () => {
  it('6 份草稿档案 + 54 条 demo 评分时前台查询只取到示例预览', async () => {
    const db = freshDraftDb()
    const published = await listPublishedContent(db)
    const profiles = await listAssistantProfiles(db)
    const sitemapItems = await getAllPublishedContent(db)
    expect(published).toHaveLength(0)
    expect(profiles).toHaveLength(0)
    expect(sitemapItems).toHaveLength(0)
    expect(await getAssistantBySlug(db, SEED_ASSISTANTS[0].slug)).toBeUndefined()

    const channel = await loadPublishedVisualData(db)
    expect(channel.preview).toBe(true)
    expect(channel.series).toEqual(SAMPLE_PREVIEW_SERIES)
    expect(channel.publishedAssistants).toHaveLength(0)
    const rendered = JSON.stringify(channel.series)
    for (const a of SEED_ASSISTANTS) expect(rendered).not.toContain(a.title)
    for (const r of SEED_REVIEWS) expect(rendered).not.toContain(r.title)
  })

  it('发布 2 个助手并替换真实评分后自动切换真实通道并移除示例标注', async () => {
    const db = freshDraftDb()
    expect(SEED_ASSISTANTS.reduce((n, a) => n + a.scores.length, 0)).toBe(54)
    for (const id of ['a0', 'a1']) {
      db.update(schema.contentItems)
        .set({ status: 'published', publishedAt: 1, demo: false })
        .where(eq(schema.contentItems.id, id))
        .run()
      for (const s of SEED_ASSISTANTS[Number(id[1])].scores) {
        db.update(schema.assistantScores)
          .set({ score: s.score, evidence: '人工复核实测' })
          .where(eq(schema.assistantScores.assistantId, id))
          .run()
      }
    }

    const profiles = await listAssistantProfiles(db)
    expect(profiles.map((p) => p.slug)).toEqual([SEED_ASSISTANTS[0].slug, SEED_ASSISTANTS[1].slug])

    const channel = await loadPublishedVisualData(db)
    expect(channel.preview).toBe(false)
    expect(channel.series.map((s) => s.label)).toEqual([SEED_ASSISTANTS[0].title, SEED_ASSISTANTS[1].title])
    expect(Object.keys(channel.series[0].scores)).toEqual(EVALUATION_DIMENSIONS.map((d) => d.id))
    expect(channel.series).not.toEqual(SAMPLE_PREVIEW_SERIES)
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/lib/draft-isolation.test.ts`
Expected: FAIL，出现 `Failed to resolve import "@/lib/visual-page-data"`。

- [x] **Step 3: 最小实现**

```ts
// lib/visual-page-data.ts
import type { AppDb } from './db/client'
import type { AssistantProfileView, AssistantScoreView } from './queries'
import { getScoresForAssistant, listAssistantProfiles } from './queries'
import { selectVisualChannel, type VisualChannel } from './visual-channel'

export interface PublishedVisualData extends VisualChannel {
  publishedAssistants: AssistantProfileView[]
  scoresById: Record<string, AssistantScoreView[]>
}

/** 前台可视化统一数据入口：只走 publishedOnly() 查询，并显式给出 preview 标记。 */
export async function loadPublishedVisualData(db: AppDb): Promise<PublishedVisualData> {
  const publishedAssistants = await listAssistantProfiles(db)
  const scoresById: Record<string, AssistantScoreView[]> = {}
  await Promise.all(
    publishedAssistants.map(async (p) => {
      scoresById[p.id] = await getScoresForAssistant(db, p.id)
    }),
  )
  const channel = selectVisualChannel(publishedAssistants, scoresById)
  return { ...channel, publishedAssistants, scoresById }
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/lib/draft-isolation.test.ts && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add lib/visual-page-data.ts tests/lib/draft-isolation.test.ts
git commit -m "feat: 统一已发布可视化数据入口并补充草稿隔离回归"
```

### Task 8: 对比页接入可视化矩阵与示例预览（对应 tasks.md 3.1）

**Files:**
- Modify: `components/content/compare-table.tsx`
- Modify: `app/compare/page.tsx`
- Test: `tests/components/compare-table.test.tsx`

**Interfaces:**
- Consumes: `ScoreMatrix`（`@/components/visuals/score-matrix`）、`SAMPLE_PREVIEW_SERIES`（`@/lib/sample-preview`）、`loadPublishedVisualData`（`@/lib/visual-page-data`）、`parseCompareIds`（`@/lib/compare`）、`VisualSeries`（`@/lib/visual-data`）。
- Produces: `CompareTable({ series, preview, guide }: { series: VisualSeries[]; preview: boolean; guide?: boolean })`；`app/compare/page.tsx` 保留 `parseCompareIds`、截断与忽略提示，不足 2 个有效已发布助手或仅 demo 评分时显示示例矩阵 + `PreviewBadge` + `/assistants` 引导，不再渲染空矩阵。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/compare-table.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CompareTable } from '@/components/content/compare-table'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { PREVIEW_LABEL } from '@/components/visuals/preview-badge'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS } from '@/scripts/seed-data'
import type { VisualSeries } from '@/lib/visual-data'

const ids = EVALUATION_DIMENSIONS.map((d) => d.id)
const realSeries: VisualSeries[] = [
  { label: '真实助手甲', scores: Object.fromEntries(ids.map((id) => [id, 80])) },
  { label: '真实助手乙', scores: Object.fromEntries(ids.map((id) => [id, 68])) },
]

describe('CompareTable 可视化对比矩阵', () => {
  it('真实通道渲染 ScoreMatrix 且不带示例预览徽标', () => {
    const html = renderToStaticMarkup(<CompareTable series={realSeries} preview={false} />)
    expect(html).toContain('<table')
    expect(html).toContain('>80<')
    expect(html).toContain('>68<')
    expect(html).toContain('最优')
    expect(html).not.toContain(PREVIEW_LABEL)
  })

  it('示例通道渲染静态示例矩阵、预览徽标与 /assistants 引导', () => {
    const html = renderToStaticMarkup(<CompareTable series={[]} preview guide />)
    expect(html).toContain('<table')
    expect(html).toContain(PREVIEW_LABEL)
    expect(html).toContain('href="/about"')
    expect(html).toContain('请至少选择 2 个已发布的助手进行对比。')
    expect(html).toContain('href="/assistants"')
    for (const s of SAMPLE_PREVIEW_SERIES) expect(html).toContain(s.label)
    for (const a of SEED_ASSISTANTS) expect(html).not.toContain(a.title)
  })

  it('对比页走 publishedOnly() 统一入口并保留 parseCompareIds 语义', () => {
    const src = readFileSync('app/compare/page.tsx', 'utf8')
    expect(src).toContain('loadPublishedVisualData')
    expect(src).toContain('parseCompareIds')
    expect(src).toContain('parsed.truncated')
    expect(src).toContain('parsed.ignored')
    expect(src).not.toContain('listPendingContent')
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/compare-table.test.tsx`
Expected: FAIL，出现 `AssertionError: expected '<div class="overflow-x-auto rounded-lg ...'` 不包含 `最优`（旧裸数字表尚未接入 `ScoreMatrix`）。

- [x] **Step 3: 最小实现**

```tsx
// components/content/compare-table.tsx
import Link from 'next/link'
import { ScoreMatrix } from '@/components/visuals/score-matrix'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import type { VisualSeries } from '@/lib/visual-data'

export interface CompareTableProps {
  series: VisualSeries[]
  preview: boolean
  guide?: boolean
}

/** 横向对比表：委托 ScoreMatrix；示例态展示静态示例矩阵与选择引导，不渲染空矩阵。 */
export function CompareTable({ series, preview, guide = false }: CompareTableProps) {
  return (
    <div className="space-y-4">
      {preview && guide ? (
        <div className="rounded-card border border-dashed border-surface-border bg-surface-subtle p-6 text-center">
          <p className="text-body-sm text-ink-secondary">请至少选择 2 个已发布的助手进行对比。</p>
          <Link
            href="/assistants"
            className="mt-4 inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
          >
            去选择助手
          </Link>
        </div>
      ) : null}
      <ScoreMatrix
        series={preview ? [...SAMPLE_PREVIEW_SERIES] : series}
        preview={preview}
      />
    </div>
  )
}
```

```tsx
// app/compare/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { CompareTable } from '@/components/content/compare-table'
import { getDb } from '@/lib/db/client'
import { parseCompareIds } from '@/lib/compare'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '助手横向对比',
  description: '选择 2–4 个 AI 购物助手，按九维度横向对比评分。',
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>
}) {
  const { ids } = await searchParams

  let visual: PublishedVisualData = {
    preview: true,
    series: [...SAMPLE_PREVIEW_SERIES],
    publishedAssistants: [],
    scoresById: {},
  }
  try {
    visual = await loadPublishedVisualData(getDb())
  } catch {
    // 数据库不可用 → 无可用助手 → 示例预览 + 引导界面
  }

  const publishedSlugs = visual.publishedAssistants.map((p) => p.slug)
  const parsed = parseCompareIds(ids, publishedSlugs)
  const selectedHasDemo = parsed.ok && parsed.ids.some((slug) =>
    visual.publishedAssistants.some((p) => p.slug === slug && p.demo === true),
  )
  const preview = !parsed.ok || visual.preview || selectedHasDemo

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-display font-semibold text-ink-primary">助手横向对比</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">最多对比 4 个助手的九维度评分。</p>
      </header>

      {parsed.ok && parsed.truncated ? (
        <p className="rounded-card border border-brand-amber bg-surface-subtle px-4 py-2 text-body-sm text-brand-amber">
          最多对比 4 个助手，已忽略其余项。
        </p>
      ) : null}
      {parsed.ok && parsed.ignored.length > 0 ? (
        <p className="rounded-card border border-surface-border bg-surface-subtle px-4 py-2 text-body-sm text-ink-secondary">
          已忽略无效或未发布的助手：{parsed.ignored.join('、')}
        </p>
      ) : null}

      <CompareTable series={visual.series} preview={preview} guide />

      <p className="text-xs text-ink-muted">
        <Link href="/assistants" className="inline-flex min-h-11 items-center underline hover:text-brand-indigo focus-ring">
          返回助手档案库
        </Link>
      </p>
    </div>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/compare-table.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add components/content/compare-table.tsx app/compare/page.tsx tests/components/compare-table.test.tsx
git commit -m "feat: 对比页接入可视化矩阵与示例预览引导"
```

archived-with: 2026-12-27-multimodal-evaluation-displays
---

### Task 9: 首页「评测洞察」主区与数据故事卡（对应 tasks.md 3.2）

**Files:**
- Modify: `app/page.tsx`
- Modify: `components/home/editorial-home.tsx`
- Test: `tests/components/editorial-insight.test.tsx`

**Interfaces:**
- Consumes: `DimensionRadar`（`@/components/visuals/dimension-radar`）、`RankingCard`（`@/components/visuals/ranking-card`）、`DataStoryCard`（`@/components/visuals/data-story-card`）、`SAMPLE_PREVIEW_SERIES`（`@/lib/sample-preview`）、`loadPublishedVisualData`（`@/lib/visual-page-data`）、`VisualSeries`（`@/lib/visual-data`）、`contentItemHref`。
- Produces: `EditorialHome` 新增可选 props `visualSeries?: VisualSeries[]`、`preview?: boolean`（默认 `SAMPLE_PREVIEW_SERIES` 与 `true`，保持既有测试兼容）；`app/page.tsx` 显式传入 `preview={visual.preview}` 与 `visualSeries={visual.series}`。插入位置为九维度罗盘之后、`<ConceptSection />` 之前；`3` 张 `DataStoryCard` 来自 `items.slice(0, 3)` 真实已发布内容，无已发布内容时该子区留空或显示图形空态。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/editorial-insight.test.tsx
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
    expect(html.indexOf('评测洞察')).toBeLessThan(html.indexOf('核心概念'))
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
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/editorial-insight.test.tsx`
Expected: FAIL，出现 `AssertionError: expected '...' to contain '评测洞察'`（首页尚未插入该主区）。

- [x] **Step 3: 最小实现**

```tsx
// app/page.tsx
import { EditorialHome } from '@/components/home/editorial-home'
import { getDb } from '@/lib/db/client'
import { listPublishedContent } from '@/lib/queries'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

// 内容在请求时读取，构建期不依赖数据库
export const dynamic = 'force-dynamic'

async function loadContent() {
  try {
    return await listPublishedContent(getDb())
  } catch {
    // 数据库不可用时降级为空列表，页面仍需正常返回 200
    return []
  }
}

async function loadVisual(): Promise<PublishedVisualData> {
  try {
    return await loadPublishedVisualData(getDb())
  } catch {
    return { preview: true, series: [...SAMPLE_PREVIEW_SERIES], publishedAssistants: [], scoresById: {} }
  }
}

export default async function HomePage() {
  const [items, visual] = await Promise.all([loadContent(), loadVisual()])
  return (
    <EditorialHome
      publishedCount={items.length}
      items={items}
      visualSeries={visual.series}
      preview={visual.preview}
    />
  )
}
```

```tsx
// components/home/editorial-home.tsx（在现有 import 后追加，并在罗盘 section 与 <ConceptSection /> 之间插入洞察 section）
import { DataStoryCard } from '@/components/visuals/data-story-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import type { VisualSeries } from '@/lib/visual-data'
```

将 `EditorialHomeProps` 扩展为：

```tsx
export interface EditorialHomeProps {
  publishedCount: number
  items: ContentItem[]
  visualSeries?: VisualSeries[]
  preview?: boolean
}
```

将函数签名改为：

```tsx
export function EditorialHome({
  publishedCount,
  items,
  visualSeries = SAMPLE_PREVIEW_SERIES,
  preview = true,
}: EditorialHomeProps) {
```

在罗盘 `</section>` 之后、`<ConceptSection />` 之前插入：

```tsx
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">评测洞察</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              以九维度图形、色阶矩阵与图文数据故事呈现评测结论，数值与色彩并重。
            </p>
          </div>
          <Link href="/compare" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            进入横向对比 →
          </Link>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <DimensionRadar
            series={visualSeries}
            title="九维度评分雷达"
            preview={preview}
          />
          <RankingCard series={visualSeries} preview={preview} />
        </div>
        {items.length > 0 ? (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((item, index) => (
              <li key={item.id}>
                <DataStoryCard
                  href={contentItemHref(item)}
                  title={item.title}
                  summary={item.summary}
                  category={TYPE_LABEL[item.type]}
                  metric="九维度 · 0–100 分"
                  seed={`story-${item.slug}`}
                  tone={coverToneForIndex(index)}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/editorial-insight.test.tsx tests/components/editorial-home.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试与既有 `editorial-home.test.tsx` 全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add app/page.tsx components/home/editorial-home.tsx tests/components/editorial-insight.test.tsx
git commit -m "feat: 首页新增评测洞察雷达、榜单与数据故事卡"
```

### Task 10: 方法论页维度图谱与同源概念卡（对应 tasks.md 3.3）

**Files:**
- Modify: `app/methodology/page.tsx`
- Modify: `components/content/concept-section.tsx`
- Test: `tests/components/methodology-visual.test.tsx`

**Interfaces:**
- Consumes: `DimensionMap`（`@/components/visuals/dimension-map`）、`CoverArt`、`coverToneForIndex`（`@/components/visuals/cover-art`）、`CONCEPT_CATEGORIES`、`groupByCategory`（`@/lib/evaluation-concepts`）、`EVALUATION_DIMENSIONS`。
- Produces: 方法论页在口径列表前展示 `DimensionMap`，保留 `CriteriaCard` 与 `ConceptSection` 的具体口径与顺序；`ConceptSection` 升级为与 `DataStoryCard` 同源的封面、分类色带与整卡热区，且保持 `tests/components/concept-section.test.tsx` 全部断言（分组/顺序/名称/摘要/`href` / `relative` / `after:absolute after:inset-0` / `focus-ring`）。OpenSpec `evaluation-concepts` delta 的「数据故事卡与概念卡同源」场景在 base-ref 已存在，本任务负责实现。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/methodology-visual.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConceptSection } from '@/components/content/concept-section'
import { DataStoryCard } from '@/components/visuals/data-story-card'
import { DimensionMap } from '@/components/visuals/dimension-map'

describe('方法论维度图谱与概念卡同源图文', () => {
  it('图谱位于九维度口径列表之前，且保留 CriteriaCard 与 ConceptSection', () => {
    const src = readFileSync('app/methodology/page.tsx', 'utf8')
    expect(src).toContain('<DimensionMap />')
    expect(src).toContain('<ConceptSection />')
    expect(src.indexOf('<DimensionMap />')).toBeLessThan(src.indexOf('EVALUATION_DIMENSIONS.map'))
    expect(src).toContain('<CriteriaCard {...dim} />')
  })

  it('DimensionMap 与 EVALUATION_DIMENSIONS 顺序一致', () => {
    const html = renderToStaticMarkup(<DimensionMap />)
    const ol = html.match(/<ol[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? ''
    expect(ol).toContain('需求澄清')
    expect(ol.indexOf('需求澄清')).toBeLessThan(ol.indexOf('商品检索准确性'))
  })

  it('ConceptSection 与 DataStoryCard 共用 CoverArt 封面、分类色带与整卡热区', () => {
    const conceptHtml = renderToStaticMarkup(<ConceptSection />)
    const storyHtml = renderToStaticMarkup(
      <DataStoryCard
        href="/wiki/concept-benchmark-composition"
        title="评测集构成"
        summary="摘要"
        category="评测词条"
        metric="九维度 · 0–100 分"
        seed="story-test"
        tone="indigo"
      />,
    )
    for (const html of [conceptHtml, storyHtml]) {
      expect(html).toContain('<svg')
      expect(html).toContain('rounded-card')
      expect(html).toContain('bg-surface-card')
      expect(html).toContain('border-surface-border')
      expect(html).toContain('shadow-card')
      expect(html).toContain('after:absolute after:inset-0')
      expect(html).toContain('bg-brand-indigo')
      expect(html).toContain('text-ink-inverse')
    }
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/methodology-visual.test.tsx`
Expected: FAIL，出现 `AssertionError: expected false to be true` 于方法论页 `<DimensionMap />` 断言，以及概念卡封面/色带断言。

- [x] **Step 3: 最小实现**

```tsx
// app/methodology/page.tsx
import type { Metadata } from 'next'
import { ConceptSection } from '@/components/content/concept-section'
import { CriteriaCard } from '@/components/content/criteria-card'
import { DimensionMap } from '@/components/visuals/dimension-map'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

export const metadata: Metadata = {
  title: '评测方法论',
  description: '九维度评测体系的逐项评分口径与证据要求。',
}

export default function MethodologyPage() {
  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">评测方法论</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          平台的每一条评分都基于以下九个维度，逐维度给出评分口径与证据要求。
          本页口径与首页评测罗盘、助手评分卡、横向对比完全同源。
        </p>
      </header>

      <DimensionMap />

      <ol className="space-y-4">
        {EVALUATION_DIMENSIONS.map((dim, i) => (
          <li key={dim.id}>
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-ink text-xs font-medium text-ink-inverse">
                {i + 1}
              </span>
              <span className="text-sm font-medium text-ink-muted">{dim.id}</span>
            </div>
            <CriteriaCard {...dim} />
          </li>
        ))}
      </ol>

      <ConceptSection />
    </div>
  )
}
```

```tsx
// components/content/concept-section.tsx
import Link from 'next/link'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'
import {
  CONCEPT_CATEGORIES,
  groupByCategory,
} from '@/lib/evaluation-concepts'

const CONCEPT_BAND: Record<ReturnType<typeof coverToneForIndex>, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

/** 核心概念区块：按四类分组的图文卡片（封面 + 分类色带 + 名称 + 摘要），链接知识库词条。
 *  首页罗盘与方法论页共用此组件，与 DataStoryCard 共用同一套封面与色带视觉语言。 */
export function ConceptSection() {
  const grouped = groupByCategory()
  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-display font-semibold text-ink-primary">核心概念</h2>
        <p className="mt-2 text-body-sm text-ink-secondary">
          评测集、评分量规、评测方法论与指标统计的核心定义，点击可查看完整词条。
        </p>
      </div>
      {CONCEPT_CATEGORIES.map((cat, catIndex) => {
        const tone = coverToneForIndex(catIndex)
        return (
          <div key={cat.id}>
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-ink">
              <span className={`h-2.5 w-2.5 rounded-pill ${CONCEPT_BAND[tone]}`} />
              {cat.label}
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {grouped[cat.id].map((concept) => (
                <li
                  key={concept.id}
                  className="relative overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift"
                >
                  <div className="relative h-20 w-full overflow-hidden">
                    <CoverArt
                      seed={`concept-${concept.id}`}
                      tone={tone}
                      label={`${cat.label}封面：${concept.name}`}
                    />
                    <span className={`absolute bottom-0 left-0 inline-flex min-h-7 items-center px-3 text-xs font-semibold text-ink-inverse ${CONCEPT_BAND[tone]}`}>
                      {cat.label}
                    </span>
                  </div>
                  <div className="p-4">
                    <Link
                      href={`/wiki/concept-${concept.id}`}
                      className="text-sm font-semibold text-ink-primary hover:text-brand-indigo hover:underline focus-ring after:absolute after:inset-0"
                    >
                      {concept.name}
                    </Link>
                    <p className="mt-1 text-body-sm text-ink-secondary">{concept.summary}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/methodology-visual.test.tsx tests/components/concept-section.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试与既有 `concept-section.test.tsx` 全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add app/methodology/page.tsx components/content/concept-section.tsx tests/components/methodology-visual.test.tsx
git commit -m "feat: 方法论页新增维度图谱并统一概念卡图文视觉"
```

### Task 11: 助手档案页容器与评分卡收敛（对应 tasks.md 3.4）

**Files:**
- Modify: `components/content/assistant-card.tsx`
- Modify: `components/content/score-card.tsx`
- Modify: `components/content/evidence-card.tsx`
- Modify: `app/assistants/page.tsx`
- Modify: `app/assistants/[slug]/page.tsx`
- Test: `tests/components/assistants-visual.test.tsx`

**Interfaces:**
- Consumes: `loadPublishedVisualData`（`@/lib/visual-page-data`）、`DimensionRadar`（`@/components/visuals/dimension-radar`）、`RankingCard`（`@/components/visuals/ranking-card`）、`scoreBand`、`BAND_STYLE`（`@/lib/visual-data`）、`computeAverageScore`（`@/lib/score-utils`）、`getAssistantBySlug`、`getScoresForAssistant`（`@/lib/queries`）。
- Produces: 档案库页与详情页复用同一套雷达/榜单版式，发布后无需改版式即可切换真实数据；`ScoreCard`、`EvidenceCard`、`AssistantCard` 全部收敛到编辑部 token，保留 `tests/components/content-cards.test.tsx` 全部断言。

- [x] **Step 1: 写失败测试**

```tsx
// tests/components/assistants-visual.test.tsx
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EvidenceCard } from '@/components/content/evidence-card'
import { ScoreCard } from '@/components/content/score-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'

const scores: AssistantScoreView[] = [
  { id: 's1', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[0].id, score: 92, evidence: '实测' },
  { id: 's2', assistantId: 'a1', dimId: EVALUATION_DIMENSIONS[1].id, score: 58, evidence: '实测' },
]

describe('助手档案可视化与 token 收敛', () => {
  it('ScoreCard 与 EvidenceCard 使用编辑部 token 且保留演示/空态语义', () => {
    const scoreHtml = renderToStaticMarkup(<ScoreCard scores={scores} demo={false} />)
    const evidenceHtml = renderToStaticMarkup(<EvidenceCard source="实测" dataDate={20261213} demo />)
    for (const html of [scoreHtml, evidenceHtml]) {
      expect(html).toContain('border-surface-border')
      expect(html).toContain('bg-surface-card')
      expect(html).toContain('rounded-card')
      expect(html).toContain('text-ink-primary')
      expect(html).not.toMatch(/slate-/)
    }
    expect(scoreHtml).toContain('text-brand-teal')
    expect(scoreHtml).toContain('text-brand-coral')
    expect(evidenceHtml).toContain('演示数据')
    expect(renderToStaticMarkup(<ScoreCard scores={scores} demo />)).toContain('待真实评测')
  })

  it('档案库页接入雷达与榜单，显式传递 preview 且只走 publishedOnly 入口', () => {
    const src = readFileSync('app/assistants/page.tsx', 'utf8')
    expect(src).toContain('loadPublishedVisualData')
    expect(src).toContain('<DimensionRadar')
    expect(src).toContain('<RankingCard')
    expect(src).toContain('preview={visual.preview}')
    expect(src).not.toContain('listPendingContent')
  })

  it('详情页仅在非 demo 且有真实评分时显示雷达，保留 metadata 与 notFound', () => {
    const src = readFileSync('app/assistants/[slug]/page.tsx', 'utf8')
    expect(src).toContain('generateMetadata')
    expect(src).toContain('notFound()')
    expect(src).toContain('demo')
    expect(src).toContain('<DimensionRadar')
    expect(src).toContain('preview={false}')
    expect(src).not.toMatch(/slate-/)
  })

  it('单序列雷达作为详情页图形等价物输出数值', () => {
    const html = renderToStaticMarkup(
      <DimensionRadar
        series={[{ label: '已发布助手', scores: Object.fromEntries(scores.map((s) => [s.dimId, s.score])) }]}
        title="已发布助手 九维度评分图"
        preview={false}
      />,
    )
    expect(html).toContain('92')
    expect(html).toContain('58')
    expect(html).toContain('—')
  })
})
```

- [x] **Step 2: 运行失败测试确认红**

Run: `npx vitest run tests/components/assistants-visual.test.tsx`
Expected: FAIL，出现 `AssertionError: expected '...' to contain 'border-surface-border'`（ScoreCard/EvidenceCard 仍是旧 slate 色板）与档案库页断言失败。

- [x] **Step 3: 最小实现**

```tsx
// components/content/assistant-card.tsx
import Link from 'next/link'
import { BAND_COLORS, scoreBand } from '@/lib/visual-data'
import type { AssistantProfileView } from '@/lib/queries'

/** 助手卡片：名称、厂商、定位与综合分（色阶点 + 数值文本）。 */
export function AssistantCard({
  profile,
  averageScore,
}: {
  profile: AssistantProfileView
  averageScore?: number
}) {
  return (
    <li className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card transition-shadow hover:shadow-lift">
      <Link href={`/assistants/${profile.slug}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink-primary hover:underline">
              {profile.title}
            </h3>
            {profile.vendor ? (
              <p className="mt-1 text-xs text-ink-muted">厂商：{profile.vendor}</p>
            ) : null}
          </div>
          {averageScore != null ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-brand-ink px-2.5 py-1 text-sm font-semibold text-ink-inverse">
              <span className="h-2 w-2 rounded-pill" style={{ backgroundColor: BAND_COLORS[scoreBand(averageScore)] }} />
              {averageScore}
            </span>
          ) : null}
        </div>
        {profile.summary ?? profile.capability ? (
          <p className="mt-2 line-clamp-2 text-body-sm text-ink-secondary">
            {profile.summary ?? profile.capability}
          </p>
        ) : null}
      </Link>
    </li>
  )
}
```

```tsx
// components/content/score-card.tsx
import { DIMENSION_BY_ID, EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { AssistantScoreView } from '@/lib/queries'
import { BAND_STYLE, scoreBand } from '@/lib/visual-data'

/** 九维度评分卡：按共享维度顺序展示分数，demo 显式标注，无评分显示空态。 */
export function ScoreCard({ scores, demo }: { scores: AssistantScoreView[]; demo: boolean }) {
  const byDim = new Map<string, AssistantScoreView>()
  for (const s of scores) {
    if (s.dimId && s.score != null) byDim.set(s.dimId, s)
  }

  // demo=true 时即使存在演示评分也显示空态，避免误发布后假分数被当成真实结论。
  const hasScores = !demo && byDim.size > 0

  return (
    <div className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-ink-primary">九维度评分</h3>
        {demo ? (
          <span className="rounded-pill bg-brand-amber/10 px-2 py-0.5 text-xs font-medium text-brand-amber">
            演示数据
          </span>
        ) : null}
      </div>

      {hasScores ? (
        <ul className="mt-4 space-y-3">
          {EVALUATION_DIMENSIONS.map((dim) => {
            const score = byDim.get(dim.id)
            const value = score?.score
            const band = value != null ? scoreBand(value) : null
            return (
              <li key={dim.id} className="border-t border-surface-border pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ink-secondary">
                    {DIMENSION_BY_ID[dim.id]?.name ?? dim.name}
                  </span>
                  {value != null && band ? (
                    <span className={`text-sm font-semibold ${BAND_STYLE[band].text}`}>{value}</span>
                  ) : (
                    <span className="text-xs text-ink-muted">未评分</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink-muted">口径：{dim.criteria}</p>
                {score?.evidence ? (
                  <p className="mt-1 text-xs text-ink-muted">证据：{score.evidence}</p>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 rounded-card border border-dashed border-surface-border bg-surface-subtle p-6 text-center text-body-sm text-ink-muted">
          待真实评测
        </p>
      )}
    </div>
  )
}
```

```tsx
// components/content/evidence-card.tsx
/** 证据卡：来源 + 数据日期 + 内容性质标注。 */
export interface EvidenceCardProps {
  source?: string
  dataDate?: number
  aiGenerated?: boolean
  demo?: boolean
}

function formatDate(value?: number): string | null {
  if (!value) return null
  // 8 位整数视为 YYYYMMDD（种子内容采用此格式）
  if (value >= 10000101 && value <= 99991231) {
    const s = String(value)
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
  }
  // 其余视为毫秒时间戳
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function EvidenceCard({ source, dataDate, aiGenerated, demo }: EvidenceCardProps) {
  const date = formatDate(dataDate)
  return (
    <div className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        {demo ? (
          <span className="rounded-pill bg-brand-amber/10 px-2 py-0.5 text-xs font-medium text-brand-amber">
            演示数据
          </span>
        ) : null}
        {aiGenerated ? (
          <span className="rounded-pill bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            AI 生成 · 待人工复核
          </span>
        ) : null}
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        {source ? (
          <div className="flex gap-2">
            <dt className="text-ink-muted">来源</dt>
            <dd className="text-ink-primary">{source}</dd>
          </div>
        ) : null}
        {date ? (
          <div className="flex gap-2">
            <dt className="text-ink-muted">数据日期</dt>
            <dd className="text-ink-primary">{date}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  )
}
```

```tsx
// app/assistants/page.tsx
import type { Metadata } from 'next'
import { AssistantCard } from '@/components/content/assistant-card'
import { EmptyState } from '@/components/empty-state'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { RankingCard } from '@/components/visuals/ranking-card'
import { getDb } from '@/lib/db/client'
import { computeAverageScore } from '@/lib/score-utils'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { loadPublishedVisualData, type PublishedVisualData } from '@/lib/visual-page-data'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '助手档案库',
  description: '主流中文 AI 购物助手的厂商、入口、能力范围与九维度评分档案。',
}

export default async function AssistantsPage() {
  let visual: PublishedVisualData = {
    preview: true,
    series: [...SAMPLE_PREVIEW_SERIES],
    publishedAssistants: [],
    scoresById: {},
  }
  try {
    visual = await loadPublishedVisualData(getDb())
  } catch {
    // 数据库不可用降级为空列表
  }

  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">助手档案库</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          厂商、入口与能力范围等客观信息，以及基于九维度体系的评分档案。
        </p>
      </header>

      <section className="grid gap-5 lg:grid-cols-2">
        <DimensionRadar series={visual.series} title="九维度评分雷达" preview={visual.preview} />
        <RankingCard series={visual.series} preview={visual.preview} />
      </section>

      {visual.publishedAssistants.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visual.publishedAssistants.map((p) => (
            <AssistantCard
              key={p.id}
              profile={p}
              averageScore={p.demo === true ? undefined : computeAverageScore(visual.scoresById[p.id] ?? [])}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="暂无已发布的助手档案" />
      )}
    </div>
  )
}
```

```tsx
// app/assistants/[slug]/page.tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ScoreCard } from '@/components/content/score-card'
import { EvidenceCard } from '@/components/content/evidence-card'
import { DimensionRadar } from '@/components/visuals/dimension-radar'
import { getDb } from '@/lib/db/client'
import { getAssistantBySlug, getScoresForAssistant } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  let profile
  try {
    profile = await getAssistantBySlug(getDb(), slug)
  } catch {
    return { title: '助手档案' }
  }
  return { title: profile?.title ?? '助手档案', description: profile?.summary ?? undefined }
}

export default async function AssistantDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  let profile
  let scores: Awaited<ReturnType<typeof getScoresForAssistant>> = []
  try {
    const db = getDb()
    profile = await getAssistantBySlug(db, slug)
    if (profile) scores = await getScoresForAssistant(db, profile.id)
  } catch {
    notFound()
  }
  if (!profile) notFound()

  // 只有已发布且非演示的评分才计入真实评分卡；演示数据留草稿故不会到这里。
  const demo = profile.demo === true
  const realScores = demo ? [] : scores.filter((s) => s.dimId != null && s.score != null)
  const byDim: Record<string, number | null> = {}
  for (const s of realScores) {
    if (s.dimId) byDim[s.dimId] = s.score
  }

  return (
    <article className="space-y-6">
      <header>
        <Link href="/assistants" className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-brand-indigo hover:underline focus-ring">
          ← 返回助手档案库
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-display font-semibold text-ink-primary">{profile.title}</h1>
            <p className="mt-1 text-body-sm text-ink-muted">
              {profile.vendor ? `厂商：${profile.vendor}` : '厂商信息待补充'}
            </p>
          </div>
          <Link
            href="/compare"
            className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
          >
            对比助手
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {profile.capability ? (
            <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <h2 className="text-section font-semibold text-ink-primary">能力范围</h2>
              <p className="mt-2 text-body-sm text-ink-secondary">{profile.capability}</p>
            </section>
          ) : null}
          {profile.entryUrl ? (
            <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <h2 className="text-section font-semibold text-ink-primary">产品入口</h2>
              <a
                href={profile.entryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-11 items-center text-body-sm text-brand-indigo underline"
              >
                访问官网 ↗
              </a>
            </section>
          ) : null}
          {!demo && realScores.length > 0 ? (
            <DimensionRadar
              series={[{ label: profile.title, scores: byDim }]}
              title={`${profile.title} 九维度评分图`}
              preview={false}
            />
          ) : null}
          <ScoreCard scores={scores} demo={demo} />
        </div>
        <aside>
          <EvidenceCard
            source={profile.source ?? undefined}
            dataDate={profile.dataDate ?? undefined}
            demo={demo}
          />
        </aside>
      </div>
    </article>
  )
}
```

- [x] **Step 4: 运行失败测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/assistants-visual.test.tsx tests/components/content-cards.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新测试与既有 `content-cards.test.tsx` 全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add components/content/assistant-card.tsx components/content/score-card.tsx components/content/evidence-card.tsx app/assistants/page.tsx "app/assistants/[slug]/page.tsx" tests/components/assistants-visual.test.tsx
git commit -m "feat: 助手档案页接入雷达与榜单并收敛编辑部 token"
```

### Task 12: 综合组件与查询回归测试（对应 tasks.md 4.1）

**Files:**
- Create: `tests/components/visual-components.test.tsx`
- Modify: `tests/lib/queries.test.ts`（追加 1 项草稿评分隔离断言）

**Interfaces:**
- Consumes: 全部 5 类组件、`EVALUATION_DIMENSIONS`、`BAND_COLORS`、`SERIES_COLORS`、`tailwind.config.ts`、`SEED_ASSISTANTS`、`SAMPLE_PREVIEW_SERIES`、`publishedOnly()` 系列函数。
- Produces: 无新增生产代码；统一守护色阶边界、数值等价物、草稿隔离、示例预览标注、九维度顺序、sticky/`overflow-x-auto`、AA token 与整卡热区。

- [x] **Step 1: 运行失败测试命令确认红（回归文件尚未创建）**

Run: `npx vitest run tests/components/visual-components.test.tsx`
Expected: FAIL，输出 `No test files found`。

- [x] **Step 2: 写回归测试**

```tsx
// tests/components/visual-components.test.tsx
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

describe('可视化组件族综合回归', () => {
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

  it('每个 SVG 都有 <title>/<desc> 与数值或文字列表等价物', () => {
    const radar = renderToStaticMarkup(
      <DimensionRadar series={SAMPLE_PREVIEW_SERIES} title="示例雷达" preview />,
    )
    const map = renderToStaticMarkup(<DimensionMap />)
    for (const html of [radar, map]) {
      expect(html).toContain('<title>')
      expect(html).toContain('<desc>')
      expect(html).toContain('role="img"')
    }
    expect(radar).toContain('58')
    expect(radar).toContain('94')
    for (const dim of EVALUATION_DIMENSIONS) {
      expect(radar).toContain(dim.name)
      expect(map).toContain(dim.name)
    }
  })

  it('三类评分可视化在 preview=true 时全部带示例徽标与 /about', () => {
    for (const html of [
      renderToStaticMarkup(<ScoreMatrix series={SAMPLE_PREVIEW_SERIES} preview />),
      renderToStaticMarkup(<RankingCard series={SAMPLE_PREVIEW_SERIES} preview />),
      renderToStaticMarkup(<DimensionRadar series={SAMPLE_PREVIEW_SERIES} title="示例" preview />),
    ]) {
      expect(html).toContain(PREVIEW_LABEL)
      expect(html).toContain('href="/about"')
      for (const a of SEED_ASSISTANTS) expect(html).not.toContain(a.title)
    }
  })

  it('九维度顺序与 EVALUATION_DIMENSIONS 一致（矩阵、图谱、雷达）', () => {
    const matrix = renderToStaticMarkup(<ScoreMatrix series={SAMPLE_PREVIEW_SERIES} preview={false} />)
    const map = renderToStaticMarkup(<DimensionMap />)
    const radar = renderToStaticMarkup(
      <DimensionRadar series={SAMPLE_PREVIEW_SERIES} title="顺序" preview={false} />,
    )
    for (let i = 1; i < EVALUATION_DIMENSIONS.length; i++) {
      const prev = EVALUATION_DIMENSIONS[i - 1].name
      const cur = EVALUATION_DIMENSIONS[i].name
      expect(matrix.indexOf(prev)).toBeLessThan(matrix.indexOf(cur))
      expect(map.indexOf(prev)).toBeLessThan(map.indexOf(cur))
      expect(radar.indexOf(prev)).toBeLessThan(radar.indexOf(cur))
    }
  })

  it('375px 矩阵首列 sticky、其余可横向滚动且列宽保底', () => {
    const html = renderToStaticMarkup(<ScoreMatrix series={SAMPLE_PREVIEW_SERIES} preview />)
    expect(html).toContain('overflow-x-auto')
    expect(html.match(/sticky left-0/g)?.length).toBeGreaterThanOrEqual(9)
    expect(html).toContain('min-w-[640px]')
    expect(html).toContain('min-w-[120px]')
  })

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
```

在 `tests/lib/queries.test.ts` 的最后一个 `describe('扩展表关联查询', ...)` 结束大括号之前追加：

```ts
  it('草稿助手的评分不进入已发布助手列表或 sitemap', async () => {
    const profiles = await listAssistantProfiles(db)
    expect(profiles.map((p) => p.slug)).toEqual(['pub-assistant'])
    const sitemapRows = await getAllPublishedContent(db)
    expect(sitemapRows.some((r) => r.slug === 'draft-assistant')).toBe(false)
    expect(sitemapRows.some((r) => r.title === '草稿词条')).toBe(false)
  })
```

- [x] **Step 3: 最小实现**

本任务为纯回归补充，不新增生产代码；Task 1–11 的实现应使上述断言全绿。若有断言失败，按失败信息在对应组件/页面范围内修正，不绕过或删除断言。

- [x] **Step 4: 运行测试确认绿 + 全量验证**

Run: `npx vitest run tests/components/visual-components.test.tsx tests/lib/queries.test.ts && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 新增与既有测试全绿；全量测试、typecheck、lint、build 全绿。

- [x] **Step 5: 提交建议（仅文案，不执行）**

```bash
git add tests/components/visual-components.test.tsx tests/lib/queries.test.ts
git commit -m "test: 补全色阶、可访问性、草稿隔离与示例预览标注回归"
```

### Task 13: 全量验证、门禁与视觉复核（对应 tasks.md 4.2）

**Files:**
- Create: `tests/components/visual-gates.test.tsx`

**Interfaces:**
- Consumes: `npm test` / `npm run typecheck` / `npm run lint` / `npm run build`、既有 4 条页面路由与组件源码、`tailwind.config.ts`、`base-ref: 263fda8f288440f4728d6639e4fee05cad1f2dae`。
- Produces: 零新增依赖与草稿隔离的静态门禁测试；1280×800 与 375×812 视觉/可访问性复核结论；不执行任何 git commit/push。

- [x] **Step 1: 运行失败测试命令确认红（门禁文件尚未创建）**

Run: `npx vitest run tests/components/visual-gates.test.tsx`
Expected: FAIL，输出 `No test files found`。

- [x] **Step 2: 写门禁测试**

```tsx
// tests/components/visual-gates.test.tsx
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAMPLE_PREVIEW_SERIES } from '@/lib/sample-preview'
import { SEED_ASSISTANTS, SEED_REVIEWS } from '@/scripts/seed-data'

const BASE_REF = '263fda8f288440f4728d6639e4fee05cad1f2dae'

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

describe('多模态展示交付门禁', () => {
  it('零新增运行时依赖（package.json 与 base-ref 完全一致）', () => {
    const base = execFileSync('git', ['show', `${BASE_REF}:package.json`], { encoding: 'utf8' })
    expect(read('package.json')).toBe(base)
  })

  it('所有示例位显式传 preview 且由 PreviewBadge 驱动', () => {
    for (const path of [
      'app/page.tsx',
      'app/compare/page.tsx',
      'app/assistants/page.tsx',
      'components/home/editorial-home.tsx',
    ]) {
      const src = read(path)
      expect(src, path).toMatch(/preview[={]/)
    }
    expect(read('components/visuals/preview-badge.tsx')).toContain('示例预览 · 非真实评测结论')
    expect(read('components/visuals/preview-badge.tsx')).toContain('href="/about"')
  })

  it('示例数据不进入 sitemap 与数据库写入路径', () => {
    expect(read('app/sitemap.ts')).not.toContain('sample-preview')
    expect(read('lib/sitemap.ts')).not.toContain('sample-preview')
    expect(read('lib/sample-preview.ts')).not.toMatch(/insert|update|delete|db\/client|queries/)
    const serialized = JSON.stringify(SAMPLE_PREVIEW_SERIES)
    for (const a of SEED_ASSISTANTS) expect(serialized).not.toContain(a.title)
    for (const r of SEED_REVIEWS) expect(serialized).not.toContain(r.title)
  })

  it('375px 矩阵横向滚动与 1280px 栅格响应式类名齐备', () => {
    const matrix = read('components/visuals/score-matrix.tsx')
    expect(matrix).toContain('overflow-x-auto')
    expect(matrix).toContain('sticky left-0')
    expect(matrix).toContain('min-w-[640px]')
    expect(read('components/home/editorial-home.tsx')).toContain('lg:grid-cols-2')
    expect(read('components/home/editorial-home.tsx')).toContain('lg:grid-cols-3')
    expect(read('components/visuals/dimension-map.tsx')).toContain('width="44"')
  })

  it('全量组件为纯服务端组件，颜色仅来自 tailwind.config.ts', () => {
    const files = [
      'components/visuals/preview-badge.tsx',
      'components/visuals/dimension-radar.tsx',
      'components/visuals/score-matrix.tsx',
      'components/visuals/ranking-card.tsx',
      'components/visuals/dimension-map.tsx',
      'components/visuals/data-story-card.tsx',
    ]
    for (const file of files) {
      const src = read(file)
      expect(src, file).not.toContain("'use client'")
      expect(src, file).not.toMatch(/#[0-9a-fA-F]{6}\b/)
    }
  })
})
```

- [x] **Step 3: 全量验证命令与人工视觉复核**

Run: `npx vitest run tests/components/visual-gates.test.tsx && npm test && npm run typecheck && npm run lint && npm run build`
Expected: 全部门禁与全量测试绿；`typecheck`、`lint`、`build` 退出码 0；`build` 不依赖数据库（页面均为 `force-dynamic`）。

人工复核（记录结果，不自动修改文件）：
1. `npm run dev` 启动本地服务，以 1280×800 与 375×812 分别访问 `/`、`/compare`、`/compare?ids=nonexistent`、`/methodology`、`/assistants`、`/about`：确认矩阵首列 sticky、其余列可横向滚动且数值不裁切；SVG 图例、数值列表、色阶与「最优」文字可读。
2. 在含 6 份草稿助手档案 + 54 条 demo 评分 + 3 篇草稿文章的库副本上复核首页与 `/compare`：页面仅显示「示例预览 · 非真实评测结论」+ `/about` 链接与 `/assistants` 引导，不出现草稿标题与分数；`/sitemap.xml` 不含示例助手名。
3. 核对 `git status --short`、`git diff --stat`、`git diff --name-only`：确认没有改动 `.comet.yaml`、`package.json`、`package-lock.json`、`lib/db/schema.ts`、`scripts/seed-data.ts`、数据库文件或前端编译产物（`static/`、`dist/`）。

- [x] **Step 4: 提交建议（仅文案，不执行）**

```bash
git add tests/components/visual-gates.test.tsx
git commit -m "test: 补充零依赖、草稿隔离与响应式交付门禁并全量验证"
```

archived-with: 2026-12-27-multimodal-evaluation-displays
---

## 自检清单（交付前逐项核对）

- [x] `openspec/changes/multimodal-evaluation-displays/tasks.md` 13 项任务与 Task 1–13 一一映射（1.1→T1、1.2→T2、1.3→T3、1.4→T4、2.1→T5、2.2→T6、2.3→T7、3.1→T8、3.2→T9、3.3→T10、3.4→T11、4.1→T12、4.2→T13）。
- [x] 0–100 分制与 `<60` / `60–74` / `75–89` / `≥90` 色阶在 `lib/visual-data.ts` 单点实现，所有可视化均带数值文本。
- [x] `lib/sample-preview.ts` 纯静态冻结常量、无 db 导入；`PreviewBadge` 文案与 `/about` 链接一致；示例位不进入 sitemap。
- [x] 查询层只调用 `publishedOnly()` 系列；`selectVisualChannel` 要求「已发布助手 ≥ 2 且存在非 demo 已发布评分」才切真实通道。
- [x] 未修改 `.comet.yaml`，未执行 git commit/push，未编写任何实现代码，只产出本计划文件。

## 执行交接

计划已保存至 `docs/superpowers/plans/2026-12-27-multimodal-evaluation-displays.md`。实施时提供两种选择：

1. **Subagent-Driven（推荐）**：每个 Task 派发全新 subagent，任务间双阶段评审。
2. **Inline Execution**：本会话内使用 `superpowers:executing-plans` 批量执行并设置检查点。

