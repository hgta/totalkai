## Why

站点当前仅使用 Tailwind 默认黑白灰与裸文本列表（`app/globals.css` 仅设置白底黑字），缺少品牌色、视觉层级、图文排布与数据感，无法承载「业界前沿的评测信息发布及交流分享平台」的定位。本变更先把全站视觉地基与页面骨架立起来，为后续多模态展示与社区互动提供统一设计规范。

## What Changes

- 建立「前沿数据编辑部」设计系统：深墨蓝主色 + 靛蓝/青绿/琥珀强调色、字体尺度、间距、圆角、阴影、渐变与玻璃拟态 token，统一写入 Tailwind 配置与全局样式。
- 重构全局外壳：吸顶深色导航（含品牌标识、主导航、搜索与社区入口预留）、页脚视觉分层、宽屏容器与响应式网格，移动端菜单保持可用。
- 首页从纯文字升级为图文结合的编辑部版式：主视觉 Hero、数据概览带、九维度可视卡片、精选内容图文卡、发布与审核状态说明区。
- 提供零外链依赖的本地 SVG/渐变封面与装饰图形组件，供各页面复用；保证色彩对比度达 WCAG AA、移动端无横向溢出。
- 空态、404、二级页面统一套用新视觉语言，原有路由、内容与审核门禁不变。

## Capabilities

### New Capabilities
- `visual-design-system`: 全站设计 token、色彩/排版/图形规范、SVG 封面与图文卡片基础组件

### Modified Capabilities
- `site-shell`: 根布局、首页定位展示与空态在视觉层级和图文呈现上的要求提升
- `site-navigation`: 全局导航与页脚在吸顶、视觉层次与响应式交互上的要求提升

## Impact

- 涉及 `app/globals.css`、`tailwind.config.ts`、`app/layout.tsx`、`app/page.tsx`、`app/not-found.tsx`、`components/site-header.tsx`、`components/site-footer.tsx`、`components/empty-state.tsx` 及新增视觉组件。
- 不新增数据库表、不改内容审核状态机、不引入外部图片 CDN 或新运行时依赖。
- 依赖顺序：本变更为视觉地基，后续 `multimodal-evaluation-displays`、`community-identity-and-auth` 复用其 token 与外壳。
