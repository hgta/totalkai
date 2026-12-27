---
change: visual-design-system-and-shell
design-doc: docs/superpowers/specs/2026-12-27-visual-design-system-and-shell-design.md
base-ref: 51d581fe81c7eb5d365374497493c4707a95aee6
archived-with: 2026-12-27-visual-design-system-and-shell
---

# 视觉设计系统与全站外壳升级 实施计划

> **给 agentic worker：** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐个实施。步骤用 `- [ ]` 勾选框跟踪。
> 本计划基于 `base-ref: 51d581fe81c7eb5d365374497493c4707a95aee6`，把 `openspec/changes/visual-design-system-and-shell/tasks.md` 的 12 项任务（1.1–4.2）拆解为可执行、带 TDD 红绿验证的步骤，对齐技术设计 `docs/superpowers/specs/2026-12-27-visual-design-system-and-shell-design.md` 与三个 delta spec（`visual-design-system`、`site-shell`、`site-navigation`）。

**Goal:** 建立「前沿数据编辑部」统一设计 token 与零外链本地 SVG 封面/图文卡片，并把首页、全局外壳与二级页面从黑白文本升级为有色彩层级、图文并茂的响应式版式，同时保持路由、内容模型、SEO 与 `publishedOnly()` 审核门禁不变。

**Architecture:** Tailwind 3 `theme.extend` 作为设计 token 唯一来源，`app/globals.css` 仅保留基础排版、焦点环与渐变/网格纹理工具类。新增纯服务端确定性 SVG 封面 `components/visuals/cover-art.tsx` 与图文卡片 `components/content/editorial-card.tsx`；首页展示层抽为纯展示组件 `components/home/editorial-home.tsx`（接收 `publishedCount` 与 `items`），`app/page.tsx` 只负责 `force-dynamic` 读取与异常降级 `[]`。全局外壳采用深墨蓝吸顶导航 + `max-w-7xl` 响应式主容器，所有视觉改动只触及类名与布局，不改任何可见文案、`href`、`aria-pressed` 与数据查询条件。

**Tech Stack:** Next.js 15.5.28 App Router / React 19 / TypeScript strict / Tailwind CSS 3.4.17 / Vitest 2.1（`renderToStaticMarkup`，`environment: 'node'`）/ npm scripts。不新增运行时依赖，不使用外部图片 CDN。

## Global Constraints

- Node ≥ 20；TypeScript strict，禁止 `any`；注释、文档与 commit message 用简体中文。
- 所有颜色/字号/圆角/阴影/渐变只来自 `tailwind.config.ts` 的 `theme.extend`，页面与组件不得退回纯 `slate` 黑白灰默认样式；正文对比度 ≥ 4.5:1，大字 ≥ 3:1（WCAG AA）。
- 交互元素点击区域 ≥ 44px（`min-h-11` / `min-w-11`）；375px 视口单列、无横向溢出；1280px 视口多列栅格。
- 零外链图片、零新增 npm 依赖；封面全部为内联 SVG，带 `role="img"` 与描述性 `aria-label`，同一 `seed` 输出必须逐字确定。
- 不改内容模型、审核状态机、`publishedOnly()`、`export const dynamic = 'force-dynamic'`、现有路由与 SEO metadata 语义；不实现九维度图表/对比矩阵（由 `multimodal-evaluation-displays` 承接），不引入社区身份或互动能力。
- 首页数据带必须按 `listPublishedContent(getDb()).length` 动态显示已发布词条数（空库或异常降级显示 `0`），严禁硬编码 `32`。
- 保留既有测试依赖的全部可见文案、`href`、`aria-pressed`、链接顺序与概念分组顺序；基线为 20 个测试文件、125 项测试全绿。
- 保留 `SiteFooter` 4 个权威外链与 `target="_blank" rel="noopener noreferrer"`；`SiteHeader` 的 `NAV_ITEMS` 7 个跳转目标一字不改。
- 每个 Task 完成后提交一次，commit message 用中文说明设计意图；不修改 `package.json`、POM 或构建配置。

archived-with: 2026-12-27-visual-design-system-and-shell
---

## File Structure（本次变更）

| 路径 | 职责 |
|---|---|
| `tailwind.config.ts` | 扩展 `brand` / `surface` / `ink` 色板、`fontSize` / `borderRadius` / `boxShadow` / `backgroundImage` token |
| `app/globals.css` | 基础排版、焦点环、渐变与网格纹理工具类 |
| `components/visuals/cover-art.tsx` | 新增：按 `seed` 确定性生成的内联 SVG/渐变封面（纯服务端） |
| `components/content/editorial-card.tsx` | 新增：图文卡片模板（封面 + 分类色带 + 标题 + 摘要 + 元数据），首页与 `/reviews` 复用 |
| `lib/content-href.ts` | 新增：`ContentItem` → 前台详情页路由的纯函数，覆盖三类 `ContentType` |
| `components/home/editorial-home.tsx` | 新增：首页编辑部展示层（Hero、数据概览带、九维度卡片、精选图文卡、审核说明区） |
| `components/site-header.tsx` | 改：深墨蓝吸顶导航、品牌标识、当前路由高亮、移动端抽屉 |
| `components/site-footer.tsx` | 改：分层版式，保留 4 个权威外链与安全属性 |
| `app/layout.tsx` | 改：`max-w-7xl` 宽屏响应式主容器，metadata 原样保留 |
| `app/page.tsx` | 改：瘦身为数据加载 + `<EditorialHome />`，保留 `force-dynamic` 与降级 |
| `components/empty-state.tsx` | 改：带 SVG 图形示意与原有引导文案 |
| `app/not-found.tsx` | 改：带装饰图形的 404，保留 404 文案与返回首页链接 |
| `components/content/concept-section.tsx` | 改：套用新 token 与分类色带，保持分组/顺序/链接不变 |
| `components/content/criteria-card.tsx` | 改：套用新 token，保持口径与证据文案不变 |
| `components/content/wiki-list-item.tsx` | 改：套用新 token，保持标签与链接不变 |
| `components/content/assistant-card.tsx` | 改：套用新 token，保持评分展示语义不变 |
| `app/wiki/wiki-browser.tsx` | 改：筛选控件套用新 token，保持 `aria-pressed` 与 `id="wiki-dimension"` 不变 |
| `app/wiki/page.tsx`、`app/assistants/page.tsx`、`app/reviews/page.tsx`、`app/methodology/page.tsx`、`app/about/page.tsx` | 改：页头容器与卡片视觉统一，内容与路由不变 |
| `tests/lib/design-tokens.test.ts` | 新增：token 存在性与 AA 对比度基线守护 |
| `tests/components/cover-art.test.tsx` | 新增：确定性、`role="img"`、`aria-label`、无外链 |
| `tests/components/site-header.test.tsx` | 新增：7 个导航目标、吸顶类、当前路由高亮、移动端菜单 |
| `tests/components/site-footer.test.tsx` | 新增：4 个外链、`rel="noopener noreferrer"` |
| `tests/components/editorial-card.test.tsx` | 新增：封面/标题/摘要/分类/链接渲染 |
| `tests/lib/content-href.test.ts` | 新增：三类内容路由映射 |
| `tests/components/empty-state.test.tsx` | 新增：图形示意与引导文案 |
| `tests/components/editorial-home.test.tsx` | 新增：动态数据带、九维度、图文卡与空态 |

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 1: 设计系统地基（tasks 1.1 + 1.2）

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/globals.css`
- Test: `tests/lib/design-tokens.test.ts`

**Interfaces:**
- Consumes: 无（本变更的第一个任务）。
- Produces: Tailwind 工具类 `brand-ink` / `brand-indigo` / `brand-teal` / `brand-amber` / `brand-coral`、`surface-canvas` / `surface-card` / `surface-subtle` / `surface-border`、`ink-primary` / `ink-secondary` / `ink-muted` / `ink-inverse`、`text-hero` / `text-display` / `text-section` / `text-body-sm`、`rounded-card` / `rounded-panel`、`shadow-card` / `shadow-lift` / `shadow-hero`、`bg-editorial-grid` / `bg-editorial-hero` / `bg-editorial-glow`；全局工具类 `.editorial-grid`、`.editorial-hero`、`.focus-ring`。后续全部任务仅消费这些 token。

- [x] **Step 1: 写失败的 token 测试**

```ts
// tests/lib/design-tokens.test.ts
import { describe, expect, it } from 'vitest'
import tailwindConfig from '@/tailwind.config'

const extend = tailwindConfig.theme.extend

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('前沿数据编辑部设计 token', () => {
  it('定义品牌色、表面色与文字色板', () => {
    expect(Object.keys(extend.colors.brand).sort()).toEqual([
      'amber', 'coral', 'indigo', 'ink', 'inkDeep', 'teal',
    ])
    expect(Object.keys(extend.colors.surface).sort()).toEqual([
      'border', 'canvas', 'card', 'subtle',
    ])
    expect(Object.keys(extend.colors.ink).sort()).toEqual([
      'inverse', 'muted', 'primary', 'secondary',
    ])
  })

  it('定义字号阶梯、圆角、阴影与渐变工具类', () => {
    expect(Object.keys(extend.fontSize)).toEqual(
      expect.arrayContaining(['hero', 'display', 'section', 'body-sm']),
    )
    expect(extend.borderRadius).toMatchObject({ card: '1rem', panel: '1.25rem', pill: '9999px' })
    expect(extend.boxShadow).toMatchObject({ card: expect.any(String), lift: expect.any(String) })
    expect(extend.backgroundImage).toMatchObject({
      'editorial-grid': expect.any(String),
      'editorial-hero': expect.any(String),
      'editorial-glow': expect.any(String),
    })
  })

  it('正文与按钮配色满足 WCAG AA（≥ 4.5:1）', () => {
    const pairs: [string, string][] = [
      [extend.colors.ink.inverse, extend.colors.brand.ink],
      [extend.colors.ink.primary, extend.colors.surface.canvas],
      [extend.colors.ink.secondary, extend.colors.surface.canvas],
      [extend.colors.ink.muted, extend.colors.surface.card],
      [extend.colors.brand.teal, extend.colors.surface.card],
      [extend.colors.brand.amber, extend.colors.surface.card],
      [extend.colors.brand.coral, extend.colors.surface.card],
    ]
    for (const [fg, bg] of pairs) {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/lib/design-tokens.test.ts`
Expected: FAIL（`extend.colors` 为 `undefined`，或 token 缺失）。

- [x] **Step 3: 扩展 Tailwind 主题**

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          ink: '#0B1B33',
          inkDeep: '#071326',
          indigo: '#3B5BDB',
          teal: '#0B7285',
          amber: '#B45309',
          coral: '#C2410C',
        },
        surface: {
          canvas: '#F6F8FC',
          card: '#FFFFFF',
          subtle: '#EEF2F8',
          border: '#DCE3EE',
        },
        ink: {
          primary: '#0F1D33',
          secondary: '#46546B',
          muted: '#5A687D',
          inverse: '#F8FAFC',
        },
      },
      fontSize: {
        hero: ['2.5rem', { lineHeight: '1.15', letterSpacing: '-0.03em' }],
        display: ['1.75rem', { lineHeight: '1.25', letterSpacing: '-0.02em' }],
        section: ['1.25rem', { lineHeight: '1.35', letterSpacing: '-0.01em' }],
        'body-sm': ['0.875rem', { lineHeight: '1.65' }],
      },
      borderRadius: {
        card: '1rem',
        panel: '1.25rem',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 27, 51, 0.05), 0 8px 24px rgba(11, 27, 51, 0.04)',
        lift: '0 8px 24px rgba(11, 27, 51, 0.10), 0 2px 6px rgba(11, 27, 51, 0.06)',
        hero: '0 24px 48px rgba(7, 19, 38, 0.28)',
      },
      backgroundImage: {
        'editorial-grid':
          'linear-gradient(to right, rgba(11, 27, 51, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 27, 51, 0.05) 1px, transparent 1px)',
        'editorial-hero':
          'radial-gradient(circle at 82% 18%, rgba(59, 91, 219, 0.45), transparent 42%), radial-gradient(circle at 12% 88%, rgba(11, 114, 133, 0.35), transparent 46%), linear-gradient(135deg, #0B1B33 0%, #071326 100%)',
        'editorial-glow':
          'linear-gradient(90deg, rgba(59, 91, 219, 0.12), rgba(11, 114, 133, 0.10), rgba(180, 83, 9, 0.08))',
      },
    },
  },
  plugins: [],
} satisfies Config
```

- [x] **Step 4: 更新全局样式基线**

```css
/* app/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: light;
}

body {
  @apply bg-surface-canvas text-ink-primary antialiased;
}

::selection {
  @apply bg-brand-indigo/20 text-ink-primary;
}

@layer utilities {
  .editorial-grid {
    background-size: 32px 32px;
    @apply bg-editorial-grid;
  }

  .editorial-hero {
    @apply bg-editorial-hero text-ink-inverse;
  }

  .focus-ring {
    @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-surface-canvas;
  }
}

a:focus-visible,
button:focus-visible,
select:focus-visible {
  outline: 2px solid #3B5BDB;
  outline-offset: 2px;
}
```

- [x] **Step 5: 运行测试确认通过**

Run: `npm test -- tests/lib/design-tokens.test.ts`
Expected: PASS（3 tests）。

- [x] **Step 6: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（20 个原有测试文件 125 项 + 新增 3 项，无类型/lint 错误）。

```bash
git add tailwind.config.ts app/globals.css tests/lib/design-tokens.test.ts
git commit -m "feat(visual): 建立前沿数据编辑部设计 token 与全局样式基线"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 2: 本地确定性 SVG 封面组件（tasks 1.3）

**Files:**
- Create: `components/visuals/cover-art.tsx`
- Test: `tests/components/cover-art.test.tsx`

**Interfaces:**
- Consumes: Task 1 的 `brand.*` 色板与 `rounded-card` token；`lib/` 不引入 React。
- Produces: `export type CoverTone = 'indigo' | 'teal' | 'amber' | 'coral' | 'ink'`；`export interface CoverArtProps { seed: string; tone?: CoverTone; label?: string; className?: string }`；`export function CoverArt(props: CoverArtProps): JSX.Element`（纯服务端组件）；`export function coverToneForIndex(index: number): CoverTone`（供九维度/四类概念按顺序稳定取色）。后续 Task 5、6、7 复用。

- [x] **Step 1: 写失败的组件测试**

```tsx
// tests/components/cover-art.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'

describe('CoverArt 本地 SVG 封面', () => {
  it('同一 seed 输出逐字确定', () => {
    const a = renderToStaticMarkup(<CoverArt seed="dimension:decision-quality" tone="indigo" label="决策质量封面" />)
    const b = renderToStaticMarkup(<CoverArt seed="dimension:decision-quality" tone="indigo" label="决策质量封面" />)
    expect(a).toBe(b)
  })

  it('不同 seed 产生不同图形', () => {
    const a = renderToStaticMarkup(<CoverArt seed="concept-a" tone="teal" />)
    const b = renderToStaticMarkup(<CoverArt seed="concept-b" tone="teal" />)
    expect(a).not.toBe(b)
  })

  it('具备 role="img" 与描述性 aria-label，且不引用外链资源', () => {
    const html = renderToStaticMarkup(<CoverArt seed="wiki-1" tone="amber" label="评测集构成封面" />)
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="评测集构成封面"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('http://')
    expect(html).not.toContain('https://')
  })

  it('未提供 label 时生成可读默认可访问名称', () => {
    const html = renderToStaticMarkup(<CoverArt seed="wiki-1" />)
    expect(html).toContain('aria-label="图文封面：wiki-1"')
  })

  it('按索引循环返回稳定色调', () => {
    expect(coverToneForIndex(0)).toBe('indigo')
    expect(coverToneForIndex(2)).toBe('amber')
    expect(coverToneForIndex(5)).toBe('indigo')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/cover-art.test.tsx`
Expected: FAIL（`Cannot find module '@/components/visuals/cover-art'`）。

- [x] **Step 3: 实现 CoverArt**

```tsx
// components/visuals/cover-art.tsx
export type CoverTone = 'indigo' | 'teal' | 'amber' | 'coral' | 'ink'

export interface CoverArtProps {
  seed: string
  tone?: CoverTone
  label?: string
  className?: string
}

const TONES: readonly CoverTone[] = ['indigo', 'teal', 'amber', 'coral', 'ink']

const PALETTE: Record<CoverTone, readonly [string, string, string]> = {
  indigo: ['#0B1B33', '#3B5BDB', '#91A7FF'],
  teal: ['#0B2B3A', '#0B7285', '#66D9E8'],
  amber: ['#2A1B0B', '#B45309', '#FCC419'],
  coral: ['#2B140E', '#C2410C', '#FFA94D'],
  ink: ['#071326', '#2B4570', '#748FFC'],
}

/** 确定性 FNV-1a 哈希：同一 seed 始终得到相同几何构图与渐变色。 */
function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash
}

export function coverToneForIndex(index: number): CoverTone {
  return TONES[((index % TONES.length) + TONES.length) % TONES.length]
}

export function CoverArt({ seed, tone, label, className = '' }: CoverArtProps) {
  const hash = hashSeed(seed)
  const resolvedTone = tone ?? coverToneForIndex(hash % TONES.length)
  const [dark, mid, light] = PALETTE[resolvedTone]
  const variant = hash % 4
  const gradientId = `cover-${hash.toString(36)}-${resolvedTone}`
  const shift = hash % 60
  const accessibleLabel = label ?? `图文封面：${seed}`

  return (
    <svg
      role="img"
      aria-label={accessibleLabel}
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={dark} />
          <stop offset="60%" stopColor={mid} />
          <stop offset="100%" stopColor={light} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={`url(#${gradientId})`} />
      <g fill="none" stroke={light} strokeOpacity="0.35" strokeWidth="1.5">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`v-${i}`} x1={i * 80 + shift} y1="0" x2={i * 80 + shift} y2="360" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={`h-${i}`} x1="0" y1={i * 80} x2="640" y2={i * 80} />
        ))}
      </g>
      {variant === 0 ? (
        <g fill="none" stroke={light} strokeOpacity="0.85" strokeWidth="3">
          <circle cx={420 + shift / 2} cy="180" r="110" />
          <circle cx={420 + shift / 2} cy="180" r="72" />
          <circle cx={420 + shift / 2} cy="180" r="34" />
          <path d={`M 60 280 L ${420 + shift / 2} 180`} stroke={light} strokeWidth="2" />
        </g>
      ) : null}
      {variant === 1 ? (
        <g fill={light} fillOpacity="0.75">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={64 + i * 88}
              y={250 - ((hash >> (i * 3)) % 11) * 16}
              width="52"
              height={((hash >> (i * 3)) % 11) * 16 + 24}
              rx="6"
            />
          ))}
        </g>
      ) : null}
      {variant === 2 ? (
        <g fill="none" stroke={light} strokeOpacity="0.8" strokeWidth="2.5">
          <polygon points={`${100 + shift},260 ${320},60 ${560},260`} />
          <polygon points={`${180 + shift},260 ${320},120 ${480},260`} />
          <line x1="320" y1="60" x2="320" y2="300" />
        </g>
      ) : null}
      {variant === 3 ? (
        <g fill={light} fillOpacity="0.7">
          <circle cx={130 + shift} cy="110" r="48" />
          <circle cx={330 + shift / 2} cy="240" r="72" fillOpacity="0.45" />
          <rect x="470" y="80" width="110" height="110" rx="16" fillOpacity="0.55" />
          <path d="M 40 320 L 220 200 L 400 320 Z" fillOpacity="0.25" />
        </g>
      ) : null}
    </svg>
  )
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/components/cover-art.test.tsx`
Expected: PASS（5 tests）。

- [x] **Step 5: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（125 + 3 + 5 = 133 项）。

```bash
git add components/visuals/cover-art.tsx tests/components/cover-art.test.tsx
git commit -m "feat(visual): 新增确定性本地 SVG 封面组件与测试"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 3: 全局吸顶导航（tasks 2.1）

**Files:**
- Modify: `components/site-header.tsx`
- Test: `tests/components/site-header.test.tsx`（新增）

**Interfaces:**
- Consumes: Task 1 的 `brand-ink` / `ink-inverse` / `surface-border` token；`NAV_ITEMS` 7 项保持原样。
- Produces: `export function SiteHeader()`；吸顶类名 `sticky top-0 z-40`；桌面/移动导航均带 `aria-current="page"` 当前路由高亮；移动端按钮保留 `aria-label="切换导航菜单"` 与 `aria-expanded`。

- [x] **Step 1: 写失败的导航测试**

```tsx
// tests/components/site-header.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/wiki' }))

import { SiteHeader } from '@/components/site-header'

describe('SiteHeader 吸顶品牌导航', () => {
  it('保留全部 7 个导航目标与品牌链接', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    for (const href of ['/', '/wiki', '/assistants', '/reviews', '/compare', '/methodology', '/about']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(html).toContain('totalk')
    expect(html).toContain('.ai')
  })

  it('使用深墨蓝吸顶样式并高亮当前路由', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    expect(html).toContain('sticky top-0 z-40')
    expect(html).toContain('bg-brand-ink')
    expect(html).toContain('aria-current="page"')
  })

  it('移动端菜单按钮具备可访问标签与 44px 点击区域', () => {
    const html = renderToStaticMarkup(<SiteHeader />)
    expect(html).toContain('aria-label="切换导航菜单"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('min-h-11')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/site-header.test.tsx`
Expected: FAIL（`sticky top-0 z-40` 与 `aria-current="page"` 缺失）。

- [x] **Step 3: 重构 SiteHeader**

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/wiki', label: '评测知识库' },
  { href: '/assistants', label: '助手档案' },
  { href: '/reviews', label: '评测文章' },
  { href: '/compare', label: '横向对比' },
  { href: '/methodology', label: '评测方法论' },
  { href: '/about', label: '数据说明' },
]

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname() ?? '/'

  return (
    <header className="sticky top-0 z-40 border-b border-brand-ink/70 bg-brand-ink text-ink-inverse shadow-hero">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center gap-2.5 rounded-card px-1 text-lg font-semibold tracking-tight text-ink-inverse focus-ring"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-indigo text-sm font-bold text-white"
          >
            T
          </span>
          <span>
            totalk<span className="text-brand-coral">.ai</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="切换导航菜单"
          className="min-h-11 rounded-card border border-ink-inverse/30 px-4 text-sm font-medium text-ink-inverse hover:bg-white/10 focus-ring md:hidden"
        >
          菜单
        </button>

        <nav aria-label="主导航" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-ring ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-ink-inverse/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>

      {open ? (
        <nav aria-label="移动端导航" className="border-t border-white/15 bg-brand-inkDeep px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium focus-ring ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-ink-inverse/90 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `npm test -- tests/components/site-header.test.tsx`
Expected: PASS（3 tests）。

- [x] **Step 5: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（136 项）。

```bash
git add components/site-header.tsx tests/components/site-header.test.tsx
git commit -m "feat(visual): 升级深墨蓝吸顶导航与当前路由高亮"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 4: 分层页脚与宽屏根布局（tasks 2.2 + 2.3）

**Files:**
- Modify: `components/site-footer.tsx`
- Modify: `app/layout.tsx`
- Test: `tests/components/site-footer.test.tsx`（新增）

**Interfaces:**
- Consumes: Task 1 的 `surface-card` / `surface-border` / `ink.*` / `brand.*` token，`lib/authoritative-sites.ts` 的 `AUTHORITATIVE_SITES`（4 项）。
- Produces: 主容器 `max-w-7xl` + `px-4 sm:px-6 lg:px-8` + `py-8 lg:py-12`，metadata 与 `lang="zh-CN"` 原样保留；页脚 4 个外链 `href`、`target`、`rel` 与文案不变。

- [x] **Step 1: 写失败的页脚测试**

```tsx
// tests/components/site-footer.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AUTHORITATIVE_SITES } from '@/lib/authoritative-sites'
import { SiteFooter } from '@/components/site-footer'

describe('SiteFooter 分层页脚', () => {
  it('保留全部 4 个权威外链与安全属性', () => {
    const html = renderToStaticMarkup(<SiteFooter />)
    expect(AUTHORITATIVE_SITES).toHaveLength(4)
    for (const site of AUTHORITATIVE_SITES) {
      expect(html).toContain(`href="${site.url}"`)
      expect(html).toContain(site.name)
      expect(html).toContain('rel="noopener noreferrer"')
      expect(html).toContain('target="_blank"')
    }
  })

  it('保留数据说明链接并采用分层视觉 token', () => {
    const html = renderToStaticMarkup(<SiteFooter />)
    expect(html).toContain('href="/about"')
    expect(html).toContain('数据说明与免责声明')
    expect(html).toContain('bg-brand-ink')
    expect(html).toContain('max-w-7xl')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/site-footer.test.tsx`
Expected: FAIL（`bg-brand-ink` 与 `max-w-7xl` 缺失）。

- [x] **Step 3: 重构 SiteFooter**

```tsx
// components/site-footer.tsx
import Link from 'next/link'
import { AUTHORITATIVE_SITES } from '@/lib/authoritative-sites'

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-ink text-ink-inverse">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-display font-semibold tracking-tight">
              totalk<span className="text-brand-coral">.ai</span>
            </p>
            <p className="mt-3 text-body-sm text-ink-inverse/90">
              中文 AI 购物助手评测知识与内容平台
            </p>
            <p className="mt-1 text-body-sm text-ink-inverse/75">
              评测数据均标注来源与数据日期，结论可复核。
            </p>
            <p className="mt-5 text-sm">
              <Link
                href="/about"
                className="inline-flex min-h-11 items-center rounded-lg border border-white/25 px-3 text-ink-inverse underline-offset-4 hover:bg-white/10 hover:underline focus-ring"
              >
                数据说明与免责声明
              </Link>
            </p>
          </div>

          <div className="lg:col-span-7">
            <h2 className="text-section font-semibold text-ink-inverse">权威中文评测站</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {AUTHORITATIVE_SITES.map((site) => (
                <li
                  key={site.url}
                  className="rounded-card border border-white/15 bg-white/5 p-4"
                >
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-medium text-white underline-offset-4 hover:underline focus-ring"
                  >
                    {site.name} ↗
                  </a>
                  <p className="mt-1 text-body-sm text-ink-inverse/75">{site.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-body-sm text-ink-inverse/70">
          totalk.ai · 中文 AI 购物助手评测平台
        </div>
      </div>
    </footer>
  )
}
```

- [x] **Step 4: 调整根布局主容器**

只修改 `app/layout.tsx` 第 30 行 `<main>` 容器， metadata 与 `<html lang="zh-CN">` 原样不动：

```tsx
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          {children}
        </main>
```

- [x] **Step 5: 运行测试确认通过**

Run: `npm test -- tests/components/site-footer.test.tsx`
Expected: PASS（2 tests）。

- [x] **Step 6: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（138 项）。

```bash
git add components/site-footer.tsx app/layout.tsx tests/components/site-footer.test.tsx
git commit -m "feat(visual): 分层页脚与 max-w-7xl 宽屏响应式主容器"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 5: 图文卡片模板与内容链接映射（tasks 3.2）

**Files:**
- Create: `components/content/editorial-card.tsx`
- Create: `lib/content-href.ts`
- Test: `tests/components/editorial-card.test.tsx`、`tests/lib/content-href.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `CoverArt` / `CoverTone`；`lib/db/schema.ts` 的 `ContentType`；`app/globals.css` 的 `.focus-ring`。
- Produces: `export interface EditorialCardProps { href: string; title: string; summary?: string | null; category: string; meta?: string; seed: string; tone?: CoverTone }`；`export function EditorialCard(props: EditorialCardProps)`；`export function contentItemHref(item: { type: ContentType; slug: string }): string`。Task 7 与 Task 8 复用。

- [x] **Step 1: 写失败的测试**

```tsx
// tests/components/editorial-card.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialCard } from '@/components/content/editorial-card'

describe('EditorialCard 图文卡片', () => {
  it('渲染封面、分类、标题、摘要与元数据，并链接到详情页', () => {
    const html = renderToStaticMarkup(
      <EditorialCard
        href="/wiki/concept-benchmark-composition"
        title="评测集构成"
        summary="由任务样本、期望输出、评分标准与元数据四部分构成。"
        category="评测集"
        meta="wiki · /wiki/concept-benchmark-composition"
        seed="concept-benchmark-composition"
        tone="indigo"
      />,
    )
    expect(html).toContain('href="/wiki/concept-benchmark-composition"')
    expect(html).toContain('评测集构成')
    expect(html).toContain('由任务样本、期望输出、评分标准与元数据四部分构成。')
    expect(html).toContain('评测集')
    expect(html).toContain('wiki · /wiki/concept-benchmark-composition')
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="评测集封面：评测集构成"')
  })

  it('摘要为空时不渲染空段落', () => {
    const html = renderToStaticMarkup(
      <EditorialCard href="/reviews/a" title="A" category="文章" seed="a" />,
    )
    expect(html.match(/<p /g)).toBeNull()
  })
})
```

```ts
// tests/lib/content-href.test.ts
import { describe, expect, it } from 'vitest'
import { contentItemHref } from '@/lib/content-href'

describe('contentItemHref 内容路由映射', () => {
  it('按内容类型映射到既有前台路由', () => {
    expect(contentItemHref({ type: 'wiki', slug: 'concept-a' })).toBe('/wiki/concept-a')
    expect(contentItemHref({ type: 'assistant_profile', slug: 'demo-bot' })).toBe('/assistants/demo-bot')
    expect(contentItemHref({ type: 'review_article', slug: 'report-1' })).toBe('/reviews/report-1')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/editorial-card.test.tsx tests/lib/content-href.test.ts`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现 contentItemHref**

```ts
// lib/content-href.ts
import type { ContentType } from './db/schema'

const TYPE_PREFIX: Record<ContentType, string> = {
  wiki: '/wiki',
  assistant_profile: '/assistants',
  review_article: '/reviews',
}

/** 前台详情页路由映射；未发布内容不进入列表，因此此处只接收已发布条目。 */
export function contentItemHref(item: { type: ContentType; slug: string }): string {
  return `${TYPE_PREFIX[item.type]}/${item.slug}`
}
```

- [x] **Step 4: 实现 EditorialCard**

```tsx
// components/content/editorial-card.tsx
import Link from 'next/link'
import { CoverArt, type CoverTone } from '@/components/visuals/cover-art'

export interface EditorialCardProps {
  href: string
  title: string
  summary?: string | null
  category: string
  meta?: string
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

export function EditorialCard({
  href,
  title,
  summary,
  category,
  meta,
  seed,
  tone = 'indigo',
}: EditorialCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift">
      <div className="relative h-40 w-full overflow-hidden sm:h-44">
        <CoverArt seed={seed} tone={tone} label={`${category}封面：${title}`} />
        <span
          className={`absolute bottom-0 left-0 inline-flex min-h-8 items-center px-3 text-xs font-semibold text-white ${BAND_TONE[tone]}`}
        >
          {category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-semibold leading-snug text-ink-primary">
          <Link href={href} className="focus-ring hover:text-brand-indigo hover:underline">
            {title}
          </Link>
        </h3>
        {summary ? (
          <p className="mt-2 text-body-sm text-ink-secondary">{summary}</p>
        ) : null}
        {meta ? (
          <p className="mt-auto pt-4 text-xs text-ink-muted">{meta}</p>
        ) : null}
      </div>
    </article>
  )
}
```

- [x] **Step 5: 运行测试确认通过**

Run: `npm test -- tests/components/editorial-card.test.tsx tests/lib/content-href.test.ts`
Expected: PASS（2 + 1 = 3 tests）。

- [x] **Step 6: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（141 项）。

```bash
git add components/content/editorial-card.tsx lib/content-href.ts tests/components/editorial-card.test.tsx tests/lib/content-href.test.ts
git commit -m "feat(visual): 新增图文卡片模板与内容路由映射"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 6: 空态与 404 视觉化（tasks 3.3）

**Files:**
- Modify: `components/empty-state.tsx`
- Modify: `app/not-found.tsx`
- Test: `tests/components/empty-state.test.tsx`（新增）

**Interfaces:**
- Consumes: Task 2 的 `CoverArt`。
- Produces: `EmptyState({ title, description })` 签名不变；`NotFound` 保留 `404`、`页面不存在，或内容尚未发布。`、`返回首页` 与 `href="/"`。

- [x] **Step 1: 写失败的空态测试**

```tsx
// tests/components/empty-state.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmptyState } from '@/components/empty-state'

describe('EmptyState 图形空态', () => {
  it('保留标题与引导文案并提供图形示意', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="还没有已发布的内容" description="内容需经人工审核后才会出现在这里。" />,
    )
    expect(html).toContain('还没有已发布的内容')
    expect(html).toContain('内容需经人工审核后才会出现在这里。')
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="空态示意图形"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('<img')
  })

  it('无 description 时仍正常渲染', () => {
    const html = renderToStaticMarkup(<EmptyState title="暂无数据" />)
    expect(html).toContain('暂无数据')
    expect(html).toContain('role="img"')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/empty-state.test.tsx`
Expected: FAIL（`role="img"` 缺失）。

- [x] **Step 3: 升级 EmptyState**

```tsx
// components/empty-state.tsx
import { CoverArt } from '@/components/visuals/cover-art'

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center rounded-panel border border-dashed border-surface-border bg-surface-card p-6 text-center sm:p-10">
      <div className="h-32 w-full max-w-xs overflow-hidden rounded-card">
        <CoverArt seed="empty-state" tone="ink" label="空态示意图形" />
      </div>
      <p className="mt-5 text-base font-semibold text-ink-primary">{title}</p>
      {description ? <p className="mt-2 max-w-md text-body-sm text-ink-secondary">{description}</p> : null}
    </div>
  )
}
```

- [x] **Step 4: 升级 404 页面**

```tsx
// app/not-found.tsx
import Link from 'next/link'
import { CoverArt } from '@/components/visuals/cover-art'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <div className="mx-auto h-48 w-full overflow-hidden rounded-panel shadow-card">
        <CoverArt seed="not-found-404" tone="ink" label="404 页面装饰图形" />
      </div>
      <p className="mt-8 text-display font-semibold tracking-tight text-ink-primary">404</p>
      <p className="mt-2 text-body-sm text-ink-secondary">页面不存在，或内容尚未发布。</p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-medium text-white shadow-card hover:bg-brand-ink focus-ring"
      >
        返回首页
      </Link>
    </div>
  )
}
```

- [x] **Step 5: 运行测试确认通过**

Run: `npm test -- tests/components/empty-state.test.tsx`
Expected: PASS（2 tests）。

- [x] **Step 6: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（143 项）。

```bash
git add components/empty-state.tsx app/not-found.tsx tests/components/empty-state.test.tsx
git commit -m "feat(visual): 空态与 404 增加本地图形示意与引导"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 7: 首页编辑部版式（tasks 3.1）

**Files:**
- Create: `components/home/editorial-home.tsx`
- Modify: `app/page.tsx`
- Modify: `components/content/concept-section.tsx`
- Test: `tests/components/editorial-home.test.tsx`（新增）

**Interfaces:**
- Consumes: Task 1 token；Task 2 `CoverArt` / `coverToneForIndex`；Task 5 `EditorialCard` / `contentItemHref`；Task 6 `EmptyState`；`lib/evaluation-dimensions.ts` 的 `EVALUATION_DIMENSIONS`（9 项）；`lib/evaluation-concepts.ts` 的 `CONCEPT_CATEGORIES`（4 类）；`lib/db/schema.ts` 的 `ContentItem`。
- Produces: `export interface EditorialHomeProps { publishedCount: number; items: ContentItem[] }` 与 `export function EditorialHome(props: EditorialHomeProps)`；`app/page.tsx` 保持 `export const dynamic = 'force-dynamic'` 与 `loadContent()` 异常降级 `[]`，传 `publishedCount={items.length}`。

- [x] **Step 1: 写失败的首页展示层测试**

```tsx
// tests/components/editorial-home.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorialHome } from '@/components/home/editorial-home'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import type { ContentItem } from '@/lib/db/schema'

const sampleItem: ContentItem = {
  id: 'c1',
  type: 'wiki',
  slug: 'concept-benchmark-composition',
  title: '评测集构成',
  status: 'published',
  createdAt: 0,
  updatedAt: 0,
  publishedAt: 0,
  summary: '由任务样本、期望输出、评分标准与元数据四部分构成。',
  tags: null,
  source: null,
  dataDate: null,
  aiGenerated: null,
  demo: null,
}

describe('EditorialHome 首页编辑部版式', () => {
  it('空库时数据带显示 0、九维度与空态，且不抛错', () => {
    const html = renderToStaticMarkup(<EditorialHome publishedCount={0} items={[]} />)
    expect(html).toContain('中文 AI 购物助手评测平台')
    expect(html).toContain('评测罗盘（九维度）')
    expect(html).toContain('还没有已发布的内容')
    expect(html).toContain('内容需经人工审核后才会出现在这里。')
    expect(html).toContain('>0<')
    expect(html).not.toContain('>32<')
    for (const dim of EVALUATION_DIMENSIONS) expect(html).toContain(dim.name)
    expect(html).toContain('href="/methodology"')
    expect(html).toContain('href="/about"')
  })

  it('有已发布内容时以图文卡片呈现，数据概览带随数量变化', () => {
    const html = renderToStaticMarkup(
      <EditorialHome publishedCount={7} items={[sampleItem]} />,
    )
    expect(html).toContain('>7<')
    expect(html).toContain('>9<')
    expect(html).toContain('>4<')
    expect(html).toContain('href="/wiki/concept-benchmark-composition"')
    expect(html).toContain('评测集构成')
    expect(html).toContain('role="img"')
    expect(html).not.toContain('还没有已发布的内容')
  })
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- tests/components/editorial-home.test.tsx`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现 EditorialHome**

```tsx
// components/home/editorial-home.tsx
import Link from 'next/link'
import { ConceptSection } from '@/components/content/concept-section'
import { EditorialCard } from '@/components/content/editorial-card'
import { EmptyState } from '@/components/empty-state'
import { CoverArt, coverToneForIndex } from '@/components/visuals/cover-art'
import { CONCEPT_CATEGORIES } from '@/lib/evaluation-concepts'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'
import { contentItemHref } from '@/lib/content-href'
import type { ContentItem } from '@/lib/db/schema'

export interface EditorialHomeProps {
  publishedCount: number
  items: ContentItem[]
}

const TYPE_LABEL: Record<ContentItem['type'], string> = {
  wiki: '评测词条',
  assistant_profile: '助手档案',
  review_article: '评测文章',
}

const BAND_TONE: Record<ReturnType<typeof coverToneForIndex>, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}

export function EditorialHome({ publishedCount, items }: EditorialHomeProps) {
  const stats = [
    { value: EVALUATION_DIMENSIONS.length, label: '评测维度', tone: 'text-brand-indigo' },
    { value: publishedCount, label: '已发布词条', tone: 'text-brand-teal' },
    { value: CONCEPT_CATEGORIES.length, label: '类核心概念', tone: 'text-brand-amber' },
  ]

  return (
    <div className="space-y-14">
      <section className="editorial-hero editorial-grid overflow-hidden rounded-panel shadow-hero">
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-7">
            <p className="inline-flex rounded-pill bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-ink-inverse">
              前沿数据编辑部 · 中文 AI 购物助手评测
            </p>
            <h1 className="mt-5 text-hero font-semibold text-white">
              中文 AI 购物助手评测平台
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-ink-inverse/90">
              totalk.ai 聚焦「AI 购物助手怎么评」与「评出来是什么」：沉淀评测方法论与指标解读，
              维护 AI 购物助手档案与评分卡，并提供可复核的横向对比与深度评测文章。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/wiki"
                className="inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-white shadow-card hover:bg-brand-teal focus-ring"
              >
                进入评测知识库
              </Link>
              <Link
                href="/methodology"
                className="inline-flex min-h-11 items-center rounded-card border border-white/30 px-5 text-sm font-medium text-white hover:bg-white/10 focus-ring"
              >
                查看九维度口径
              </Link>
            </div>
          </div>
          <div className="h-56 overflow-hidden rounded-card border border-white/20 shadow-hero lg:col-span-5 lg:h-72">
            <CoverArt seed="hero-compass" tone="ink" label="评测罗盘主视觉图形" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-px border-t border-white/15 bg-white/10 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-brand-ink px-6 py-5 text-center">
              <p className={`text-display font-semibold ${stat.tone}`}>{stat.value}</p>
              <p className="mt-1 text-body-sm text-ink-inverse/80">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">评测罗盘（九维度）</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              平台的每一条评分都基于这套维度体系，逐维度给出评分口径与证据。
            </p>
          </div>
          <Link href="/methodology" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            查看完整评分口径 →
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EVALUATION_DIMENSIONS.map((dimension, index) => {
            const tone = coverToneForIndex(index)
            return (
              <li
                key={dimension.id}
                className="overflow-hidden rounded-card border border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift"
              >
                <Link
                  href={`/wiki?dimension=${dimension.id}`}
                  className="block h-full focus-ring"
                >
                  <div className={`h-1.5 w-full ${BAND_TONE[tone]}`} />
                  <div className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-ink text-xs font-semibold text-white">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-base font-semibold text-ink-primary">{dimension.name}</h3>
                    </div>
                    <p className="mt-3 line-clamp-3 text-body-sm text-ink-secondary">
                      {dimension.criteria}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <ConceptSection />

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-display font-semibold text-ink-primary">最新内容</h2>
            <p className="mt-2 text-body-sm text-ink-secondary">
              仅展示通过人工审核并已发布的词条、档案与评测文章。
            </p>
          </div>
          <Link href="/reviews" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
            浏览全部评测文章 →
          </Link>
        </div>
        <div className="mt-6">
          {items.length === 0 ? (
            <EmptyState
              title="还没有已发布的内容"
              description="内容需经人工审核后才会出现在这里。"
            />
          ) : (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => (
                <li key={item.id}>
                  <EditorialCard
                    href={contentItemHref(item)}
                    title={item.title}
                    summary={item.summary}
                    category={TYPE_LABEL[item.type]}
                    meta={`${TYPE_LABEL[item.type]} · /${item.slug}`}
                    seed={`content-${item.slug}`}
                    tone={coverToneForIndex(index)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-panel border border-surface-border bg-editorial-glow p-6 sm:p-8">
        <h2 className="text-section font-semibold text-ink-primary">发布与审核说明</h2>
        <p className="mt-2 text-body-sm text-ink-secondary">
          本站内容遵循「草稿 → 待审 → 发布」状态机，仅已发布内容对前台可见；
          每条结论标注来源与数据日期，确保评分有依据、数据可溯源。
        </p>
        <Link
          href="/about"
          className="mt-4 inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-white hover:bg-brand-indigo focus-ring"
        >
          查看数据说明与免责声明
        </Link>
      </section>
    </div>
  )
}
```

- [x] **Step 4: 瘦身 app/page.tsx**

```tsx
// app/page.tsx
import { EditorialHome } from '@/components/home/editorial-home'
import { getDb } from '@/lib/db/client'
import { listPublishedContent } from '@/lib/queries'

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

export default async function HomePage() {
  const items = await loadContent()
  return <EditorialHome publishedCount={items.length} items={items} />
}
```

- [x] **Step 5: 概念区块套用新视觉 token（保留文案、顺序与链接）**

只替换 `components/content/concept-section.tsx` 的标题与卡片类名，不改 `CONCEPT_CATEGORIES` / `groupByCategory()` 遍历顺序、`concept.name` / `concept.summary` / `href={`/wiki/concept-${concept.id}`}`：

```tsx
    <section className="space-y-8">
      <div>
        <h2 className="text-display font-semibold text-ink-primary">核心概念</h2>
        <p className="mt-2 text-body-sm text-ink-secondary">
          评测集、评分量规、评测方法论与指标统计的核心定义，点击可查看完整词条。
        </p>
      </div>
      {CONCEPT_CATEGORIES.map((cat, catIndex) => (
        <div key={cat.id}>
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-ink">
            <span className={`h-2.5 w-2.5 rounded-pill ${CONCEPT_BAND[coverToneForIndex(catIndex)]}`} />
            {cat.label}
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grouped[cat.id].map((concept) => (
              <li
                key={concept.id}
                className="rounded-card border border-surface-border bg-surface-card p-4 shadow-card transition-shadow hover:shadow-lift"
              >
                <Link
                  href={`/wiki/concept-${concept.id}`}
                  className="text-sm font-semibold text-ink-primary hover:text-brand-indigo hover:underline focus-ring"
                >
                  {concept.name}
                </Link>
                <p className="mt-1 text-body-sm text-ink-secondary">{concept.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
```

并在文件顶部补充：

```tsx
import { coverToneForIndex } from '@/components/visuals/cover-art'

const CONCEPT_BAND: Record<ReturnType<typeof coverToneForIndex>, string> = {
  indigo: 'bg-brand-indigo',
  teal: 'bg-brand-teal',
  amber: 'bg-brand-amber',
  coral: 'bg-brand-coral',
  ink: 'bg-brand-ink',
}
```

- [x] **Step 6: 运行测试确认通过**

Run: `npm test -- tests/components/editorial-home.test.tsx tests/components/concept-section.test.tsx`
Expected: PASS（2 + 4 = 6 tests，既有概念分组/顺序/链接断言全绿）。

- [x] **Step 7: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（145 项）。

```bash
git add components/home/editorial-home.tsx app/page.tsx components/content/concept-section.tsx tests/components/editorial-home.test.tsx
git commit -m "feat(visual): 首页升级为品牌 Hero、动态数据概览带与图文内容卡"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 8: 二级页面视觉统一（tasks 3.4）

**Files:**
- Modify: `app/wiki/page.tsx`、`app/wiki/wiki-browser.tsx`、`app/assistants/page.tsx`、`app/reviews/page.tsx`、`app/methodology/page.tsx`、`app/about/page.tsx`
- Modify: `components/content/criteria-card.tsx`、`components/content/wiki-list-item.tsx`、`components/content/assistant-card.tsx`
- Test: `npm test`（复用 `tests/components/content-cards.test.tsx`、`tests/components/concept-section.test.tsx` 与全量回归）

**Interfaces:**
- Consumes: Task 1 token；Task 5 `EditorialCard`；Task 6 `EmptyState`；Task 7 `CONCEPT_BAND` 色带思路。
- Produces: 二级页面统一页头容器 `rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8`，无路由、metadata、查询条件与可见文案变化。

- [x] **Step 1: 先跑既有组件测试建立基线**

Run: `npm test -- tests/components/content-cards.test.tsx tests/components/concept-section.test.tsx tests/lib/wiki-filters.test.ts`
Expected: PASS（9 + 4 + 全部筛选测试）。

- [x] **Step 2: 统一 5 个二级页面的页头与空态**

对下列文件只替换外壳类名与空态容器，保留 `metadata`、`dynamic = 'force-dynamic'`、`searchParams`、数据读取与 try/catch 降级：

- `app/wiki/page.tsx`：`<div className="space-y-8">`；页头改为 `<header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">`，`h1` 用 `text-display font-semibold text-ink-primary`，`p` 用 `text-body-sm text-ink-secondary`。
- `app/assistants/page.tsx`：同样页头；空态 `<p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">暂无已发布的助手档案</p>` 替换为 `<EmptyState title="暂无已发布的助手档案" />`（导入 `EmptyState`，文案逐字保留）；列表栅格改为 `grid gap-4 sm:grid-cols-2 lg:grid-cols-3`。
- `app/reviews/page.tsx`：同样页头；列表 `<li>` 改为如下结构（保留 `formatDate` 与 `a.demo` 时的演示声明），空态替换为 `<EmptyState title="暂无已发布的评测文章" />`，文案逐字保留：

```tsx
<ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
  {articles.map((a) => (
    <li key={a.id} className="space-y-3">
      <EditorialCard
        href={`/reviews/${a.slug}`}
        title={a.title}
        summary={a.summary}
        category="评测文章"
        meta={a.publishedAt ? formatDate(a.publishedAt) : undefined}
        seed={`review-${a.slug}`}
        tone="coral"
      />
      {a.demo ? (
        <div className="mt-3">
          <EvidenceCard demo aiGenerated />
        </div>
      ) : null}
    </li>
  ))}
</ul>
```

- `app/methodology/page.tsx`：同样页头；序号徽标 `bg-slate-800 text-white` 改为 `bg-brand-ink text-white`，`<ol>` 容器加 `space-y-4`。
- `app/about/page.tsx`：同样页头与 `Section` 标题/正文 token；「演示数据声明」提示框保留 `border-amber-200 bg-amber-50 text-amber-900` 与全部原文（该警示语义优先于色板统一）。

- [x] **Step 3: 升级共享内容卡片与筛选控件**

- `components/content/criteria-card.tsx`：容器改为 `rounded-card border border-surface-border bg-surface-card p-5 shadow-card`，标题 `text-ink-primary`，小标签 `text-brand-ink`，正文 `text-ink-secondary`；`name` / `criteria` / `evidence` 文案与 `EvaluationDimension` 解构签名不变。
- `components/content/wiki-list-item.tsx`：容器加 `rounded-card border-surface-border bg-surface-card shadow-card transition-shadow hover:shadow-lift`；标签 `bg-surface-subtle text-ink-secondary`；标题 `text-ink-primary`、摘要 `text-ink-secondary`；保留 `href={`/wiki/${entry.slug}`}`、`line-clamp-2` 与全部标签文本。
- `components/content/assistant-card.tsx`：容器同 `wiki-list-item`；评分徽标 `bg-slate-800 text-white` 改为 `bg-brand-ink text-white`；厂商/摘要改 `text-ink-muted` / `text-ink-secondary`；`href={`/assistants/${profile.slug}`}` 与 `averageScore` 展示不变。
- `app/wiki/wiki-browser.tsx`：选中态 `bg-slate-800 text-white` 改为 `bg-brand-ink text-white`，未选中态 `border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle`；`<select>` 改为 `border-surface-border bg-surface-card text-ink-primary`；所有按钮补 `min-h-11`；保留 `aria-pressed`、`id="wiki-dimension"`、`WIKI_SCENARIOS` 与 `EVALUATION_DIMENSIONS` 遍历顺序。

- [x] **Step 4: 运行测试确认语义未破坏**

Run: `npm test -- tests/components/content-cards.test.tsx tests/components/concept-section.test.tsx tests/lib/wiki-filters.test.ts`
Expected: PASS（原有断言全绿，无文案或链接回归）。

- [x] **Step 5: 全量回归并提交**

Run: `npm test && npm run typecheck && npm run lint`
Expected: PASS（145 项，无新增失败）。

```bash
git add app/wiki/page.tsx app/wiki/wiki-browser.tsx app/assistants/page.tsx app/reviews/page.tsx app/methodology/page.tsx app/about/page.tsx components/content/criteria-card.tsx components/content/wiki-list-item.tsx components/content/assistant-card.tsx
git commit -m "feat(visual): 二级页面与共享卡片套用编辑部设计 token"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Task 9: 全量验证与视觉回归（tasks 4.1 + 4.2）

**Files:**
- 无代码改动；仅执行验证与记录结果。

**Interfaces:**
- Consumes: Task 1–8 的全部产出。
- Produces: 三条验证命令全绿 + 1280px / 375px 视口的人工复核结论。

- [x] **Step 1: 运行单元测试**

Run: `npm test`
Expected: PASS（28 个测试文件、145 项测试；基线 20 文件 125 项 + 新增 8 文件 20 项，0 failed）。

- [x] **Step 2: 运行类型检查**

Run: `npm run typecheck`
Expected: PASS（`tsc --noEmit` 退出码 0，无类型错误）。

- [x] **Step 3: 运行 Lint**

Run: `npm run lint`
Expected: PASS（`next lint` 无 error / warning）。

- [x] **Step 4: 构建产物验证（可选但推荐）**

Run: `npm run build`
Expected: PASS（Next.js 生产构建成功；仅本地/CI 执行，不在服务器执行）。

- [x] **Step 5: 1280px 与 375px 视口人工复核**

Run: `npm run dev`，然后访问 `http://localhost:3000/`、`/wiki`、`/assistants`、`/reviews`、`/methodology`、`/about` 与任一不存在的路径（如 `/not-exist`），在浏览器 DevTools 分别切换 1280×800 与 375×812 视口，逐项核对：

- 首页 Hero、数据概览带（9 / 实际已发布词条数 / 4）、九维度彩色卡片、核心概念、图文内容卡与审核说明区均可见；数据带数字与数据库 `published` 数量一致（空库为 `0`，不出现写死的 `32`）。
- 导航吸顶：向下滚动后 `SiteHeader` 仍位于视口顶部，当前路由高亮正确；375px 下「菜单」按钮可展开 7 个导航项且点击后关闭。
- 空态与 404：含 SVG 示意图形与原有引导文案，`返回首页` 可跳转。
- 无横向溢出：`document.documentElement.scrollWidth <= window.innerWidth`（1280 与 375 两档）。
- 对比度：正文、标签、按钮符合 AA（≥ 4.5:1），交互元素高度 ≥ 44px；观察并记录强调色饱和度与字号尺度，若需微调仅改 `tailwind.config.ts` 色值后重跑 Task 1 对比度测试与 Step 1–3。
- 无外链图片请求：DevTools Network 面板过滤 `img` 与 `http`，确认页面无外部图片/CDN 请求。

- [x] **Step 6: 提交验证记录（如有微调）**

```bash
git status --short
git commit -m "chore(visual): 完成视觉回归与 1280/375 视口校准"
```

archived-with: 2026-12-27-visual-design-system-and-shell
---

## Self-Review（对照 spec 与 delta spec）

| 需求来源 | 覆盖任务 |
|---|---|
| `visual-design-system`: 全站统一设计 token、WCAG AA | Task 1（含对比度单测）、Task 9 |
| `visual-design-system`: 图文卡片与本地 SVG 封面、`role="img"`、`aria-label`、离线可用 | Task 2、Task 5、Task 7、Task 8 |
| `visual-design-system`: 375px 无横向溢出、键盘可达与语义化 | Task 1（focus-ring）、Task 3、Task 4、Task 9 |
| `site-shell`: 主视觉 Hero、数据概览带、图文卡片、评测罗盘预告区 | Task 7 |
| `site-shell`: 空列表展示图形空态与引导、HTTP 200 | Task 6、Task 7（保留 `force-dynamic` 与 `loadContent` 降级） |
| `site-navigation`: 深墨蓝吸顶导航、品牌标识、当前位置提示、移动端菜单、跳转目标不变 | Task 3 |
| `site-navigation`: 分层页脚、4 个权威外链、`rel="noopener noreferrer"` | Task 4 |
| `tasks.md` 1.1–1.3 / 2.1–2.3 / 3.1–3.4 / 4.1–4.2 | Task 1–9 全覆盖 |

- **无占位符**：每个代码步骤给出完整代码与精确命令；所有类型、函数与 token 名称在消费者任务中保持一致（`CoverArt`、`CoverTone`、`coverToneForIndex`、`EditorialCard`、`contentItemHref`、`EditorialHome`、`EmptyState`）。
- **类型一致性**：`contentItemHref` 接受 `{ type: ContentType; slug: string }`，`EditorialHome` 传入 `ContentItem[]`（满足该结构）；`EditorialCardProps.tone` 与 `CoverArtProps.tone` 均为 `CoverTone`；`EmptyStateProps` 保持 `{ title: string; description?: string }` 未变。
