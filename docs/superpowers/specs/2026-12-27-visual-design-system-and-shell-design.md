---
comet_change: visual-design-system-and-shell
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-27-visual-design-system-and-shell
status: final
---

# 视觉设计系统与全站外壳升级 · 技术设计

## Context

站点目前 `app/globals.css` 仅 11 行（`bg-white text-slate-900`），`tailwind.config.ts` 无主题扩展；`app/page.tsx` 输出标题、九维度纯文本列表与条目行，`components/site-header.tsx` 为白底灰字导航。数据库现有 32 条 `published` wiki，6 份助手档案、3 篇文章与 54 条评分仍为 `draft`，因此视觉升级必须在仅依赖已发布内容时依然饱满，且保持内容审核门禁不变。

上游事实源：`openspec/changes/visual-design-system-and-shell/proposal.md`、`design.md`、`tasks.md` 与 `specs/*/spec.md`。

## Goals / Non-Goals

**Goals:**
- 建立统一「前沿数据编辑部」设计 token 与可复用图文组件
- 首页按「品牌主张 + 数据概览带 + 图文内容卡」呈现，全站外壳具备色彩层级与视觉识别度
- 零外链图片、零新增运行时依赖、保持现有路由与 SEO 语义

**Non-Goals:**
- 不改内容模型、审核状态机与 `publishedOnly()` 门禁
- 不实现九维度图表/对比矩阵（交由 `multimodal-evaluation-displays`）
- 不引入社区身份或互动能力

## Decisions

1. **Tailwind `theme.extend` 为 token 唯一来源（方案 A）**
   - 在 `tailwind.config.ts` 扩展 `brand.ink`（深墨蓝）、`brand.indigo`、`brand.teal`、`brand.amber`、`brand.coral`、中性 `surface` 与 `ink` 色板，并扩展字号阶梯、圆角、阴影与背景图工具类。
   - `app/globals.css` 只保留 `@tailwind` 指令、基础排版、焦点环、渐变与网格纹理工具类。
   - 备选 B（独立 CSS 变量样式表）支持换肤但与 Tailwind 类双轨易漂移；备选 C（UI 组件库）引入依赖且削弱定制感。

2. **首屏「品牌主张 + 数据概览带」**
   - 深色全宽 Hero 承载站点定位、九维度入口与 CTA；底部悬浮数据条展示 9 维度 / 已发布词条数（来自 `listPublishedContent` 实际长度，空库降级显示 0）/ 4 类概念。
   - 其后为九维度彩色卡片、核心概念图文卡与最新内容编辑部列表；数据条不硬编码 32，随发布状态动态变化。

3. **纯服务端本地 SVG/渐变封面组件**
   - `components/visuals/cover-art.tsx`：接受 `seed`（维度 id 或 slug）、`tone` 与 `label`，用确定性哈希选择几何图形与渐变配色，输出内联 SVG，`role="img"` + `aria-label`。
   - `components/content/editorial-card.tsx`：封面 + 分类色带 + 标题 + 摘要 + 元数据，供首页与二级列表复用；无外部图片请求。
   - 备选：外部图片 CDN 在离线环境失效且引入版权与外链依赖。

4. **外壳与响应式**
   - `SiteHeader` 改为深墨蓝吸顶导航（`sticky top-0 z-40`），保留全部 `NAV_ITEMS` 与移动端展开菜单，新增当前路由高亮或视觉锚点但不改跳转目标。
   - 根布局主容器扩展至 `max-w-7xl`，375px 单列、1280px 多列栅格；正文/按钮对比度 ≥ WCAG AA，交互点击区域 ≥ 44px。

5. **兼容性与降级**
   - 首页继续 `export const dynamic = 'force-dynamic'`，`loadContent()` 异常降级 `[]`，页面返回 200 并渲染带图形的空态。
   - 空态与 404 复用封面/装饰图形与明确引导文案；既有测试依赖的可见文案与链接语义保留。

## Risks / Trade-offs

- [视觉改动破坏组件测试选择器] → 仅改类名与布局，保留标题、链接文本与 `href`；以 `npm test` 回归。
- [深色导航与浅色正文割裂] → Hero 与导航同色系衔接，辅以强调色 CTA，1280/375 两档截图校准。
- [纯 SVG 图形表现力上限] → 采用数据化抽象几何契合评测平台调性，封面槽位后续可替换真实评测截图。

## Migration Plan

纯前端样式与组件变更，无数据库迁移。部署随常规 Next.js 构建更新静态资源；回退按文件还原样式与外壳组件，内容与审核数据不受影响。

## Testing Strategy

- 组件测试：`tests/components/cover-art.test.tsx` 覆盖确定性输出、`role="img"`、`aria-label`；`tests/components/empty-state.test.tsx`（或扩展现有卡片测试）覆盖空态图形与引导文案。
- 全量回归：`npm test`、`npm run typecheck`、`npm run lint`。
- 人工视觉复核：1280px 与 375px 视口检查首页、导航、空态、404 的对比度与横向溢出。

## Open Questions

无阻塞问题；强调色饱和度与字体尺度在构建阶段结合页面实际渲染微调。
