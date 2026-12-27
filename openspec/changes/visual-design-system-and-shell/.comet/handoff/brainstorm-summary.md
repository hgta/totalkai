# Brainstorm Summary

- Change: visual-design-system-and-shell
- Date: 2026-12-27

## 确认的技术方案

采用方案 A：Tailwind `theme.extend` 作为设计 token 唯一来源，全局 CSS 仅承载渐变、网格纹理与排版基线；新增纯服务端本地 SVG/渐变封面组件 `components/visuals/cover-art.tsx`（按维度 id/slug 确定性生成，带 `role="img"` 与 `aria-label`）与图文卡片 `components/content/editorial-card.tsx`。

首屏结构确认为「品牌主张 + 数据概览带」：深色 Hero 展示站点定位与九维度入口，底部悬浮数据条显示 9 维度 / 32 已发布词条 / 4 类概念，随后滚动到图文卡片与精选内容。

架构与边界：`app/page.tsx` 保持 `force-dynamic` 与 `listPublishedContent(getDb())` 单一入口，DB 异常降级空态 200；所有视觉组件纯服务端；`SiteHeader` 改深墨蓝吸顶导航保留移动端菜单与全部跳转目标；二级页面只换容器与卡片视觉，不动路由、内容与审核门禁。

## 关键取舍与风险

- 本地抽象数据图形替代摄影图片：离线可用、无版权与外链失效风险，表现力由图形语言与配色层级补足。
- 深墨蓝吸顶导航与浅色画布需截图复核衔接，避免视觉割裂；正文对比度 ≥ WCAG AA。
- 既有测试依赖可见文案，视觉升级保留文本与链接语义，375px 视口无横向溢出，点击区域 ≥ 44px。

## 测试策略

- `npm test`、`npm run typecheck`、`npm run lint` 全量回归。
- 为封面可访问性与空态补组件测试；1280px / 375px 视口截图复核对比度与横向溢出。

## Spec Patch

无。
