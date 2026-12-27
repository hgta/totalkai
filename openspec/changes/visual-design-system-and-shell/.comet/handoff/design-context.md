# Comet Design Handoff

- Change: visual-design-system-and-shell
- Phase: design
- Mode: compact
- Context hash: db020ada86a621581c92e124befc10de38800da4491e8d7ccc2ff5312e3a05b4

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/visual-design-system-and-shell/proposal.md

- Source: openspec/changes/visual-design-system-and-shell/proposal.md
- Lines: 1-26
- SHA256: 2adf47f452a6c3526f2d4a48685811472c266374c7fd4ce57b3a3f13d72ff5f0

```md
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
```

## openspec/changes/visual-design-system-and-shell/design.md

- Source: openspec/changes/visual-design-system-and-shell/design.md
- Lines: 1-35
- SHA256: 67cf20156b8839429c73815b9ee6a154abd81d46a8f143d3b3021ef185d1ff77

```md
## Context

当前 `app/globals.css` 仅 11 行（白底黑字），`tailwind.config.ts` 无主题扩展；页面为单栏 `max-w-5xl` 纯文本列表。数据库已有 32 条已发布 wiki，其余助手档案/文章处于草稿态，因此视觉升级必须在不依赖草稿数据的前提下依然饱满。

## Goals / Non-Goals

**Goals:**
- 建立统一、可扩展的「前沿数据编辑部」视觉 token 与组件规范
- 首页与全站外壳从黑白文本升级为有色彩层级、图文并茂的编辑部版式
- 零外链图片、零新增运行时依赖

**Non-Goals:**
- 不改内容模型、审核状态机、路由契约与 SEO 元数据语义
- 不实现图表/矩阵（由 `multimodal-evaluation-displays` 承接）或社区互动

## Decisions

1. **Tailwind theme.extend + CSS 自定义属性作为 token 唯一来源**：在 `tailwind.config.ts` 扩展 `brand`（墨蓝/靛蓝/青绿/琥珀/珊瑚）、`surface`、`ink` 色板与字体/阴影/圆角，全局 CSS 仅承载渐变、网格纹理与基础排版。理由：与现有 Tailwind 3 工程一致，避免引入 CSS-in-JS 运行依赖。备选：独立 CSS 变量文件手工管理 → 与 Tailwind 类对不上，维护成本高。
2. **深墨蓝页头 + 浅色编辑部画布**：导航使用深色高对比建立品牌锚点，正文保持浅色以保证长文阅读舒适；强调色仅用于分类、评分与行动点，控制饱和度避免廉价感。
3. **本地 SVG / CSS 渐变封面组件**：以维度 id、分类或 slug 为种子生成确定性几何/网格纹理封面，配 `role="img"` 与 `aria-label`。理由：离线可用、无版权与加载失败风险、体积可控。备选：外部图片 CDN → 离线预览失效且引入外链依赖。
4. **宽屏容器 + 12 列响应式栅格**：桌面端 `max-w-7xl`，移动端单列；交互元素点击区域 ≥ 44px，正文对比度 ≥ WCAG AA。

## Risks / Trade-offs

- [视觉升级影响既有组件测试选择器] → 保留原有文本与链接语义，优先修改类名与布局，不随意改测试依赖的可见文案。
- [深色页头与浅色主内容对比生硬] → 用渐变过渡带与强调色 CTA 衔接，实机截图复核 1280/375 两档视口。
- [纯 CSS/SVG 图形表现力弱于摄影图] → 用数据化抽象图形契合「评测平台」定位，后续有真实评测截图时可直接替换封面槽位。

## Migration Plan

纯前端样式与组件变更，数据库与内容不变；部署后静态资源随 Next.js 构建更新，无需数据迁移，回退只需还原样式与外壳文件。

## Open Questions

无阻塞问题；封面配色与字体尺度在 design/build 阶段以实际页面截图校准。
```

## openspec/changes/visual-design-system-and-shell/tasks.md

- Source: openspec/changes/visual-design-system-and-shell/tasks.md
- Lines: 1-23
- SHA256: eba3e5f0555c8ad94ffaf740b60392a89f64a1215f9308d061b020ccb960a0ab

```md
## 1. 设计系统地基

- [ ] 1.1 在 `tailwind.config.ts` 扩展「前沿数据编辑部」色板（墨蓝/靛蓝/青绿/琥珀/珊瑚）、字体尺度、圆角与阴影 token
- [ ] 1.2 更新 `app/globals.css`：全局排版基线、渐变与网格纹理工具类、focus 环与 AA 对比度校验
- [ ] 1.3 新增 `components/visuals/cover-art.tsx`（按维度或 slug 确定性生成的本地 SVG/渐变封面，含 `role="img"` 与 `aria-label`）

## 2. 全局外壳升级

- [ ] 2.1 重构 `components/site-header.tsx`：深墨蓝吸顶导航、品牌标识、当前位置提示、移动端抽屉菜单
- [ ] 2.2 重构 `components/site-footer.tsx`：分层版式，保留 4 个权威评测站外链与安全属性
- [ ] 2.3 调整 `app/layout.tsx` 主容器为宽屏响应式栅格，保持 SEO 元数据与 404 语义

## 3. 首页与通用组件视觉化

- [ ] 3.1 重构 `app/page.tsx`：Hero 主视觉、数据概览带、九维度彩色卡片、精选内容图文卡与审核说明区
- [ ] 3.2 新增 `components/content/editorial-card.tsx` 图文卡片模板，供首页与二级列表页复用
- [ ] 3.3 升级 `components/empty-state.tsx` 与 `app/not-found.tsx`：带图形示意与明确引导
- [ ] 3.4 二级页面（`/wiki`、`/assistants`、`/reviews`、`/methodology`、`/about`）套用新卡片与容器视觉，不改内容与路由

## 4. 验证与回归

- [ ] 4.1 运行 `npm test`、`npm run typecheck`、`npm run lint` 并确认无新增失败
- [ ] 4.2 在 1280px 与 375px 视口截图复核首页、导航与空态，确认无横向溢出、文字对比度达标
```

## openspec/changes/visual-design-system-and-shell/specs/site-navigation/spec.md

- Source: openspec/changes/visual-design-system-and-shell/specs/site-navigation/spec.md
- Lines: 1-15
- SHA256: b47933de0475090e30d3a7d96a4d20977fd9111fce5b65bf87837fdf1ce400fb

```md
## ADDED Requirements

### Requirement: 吸顶品牌导航与视觉分层

系统 SHALL 将全局页头升级为深墨蓝吸顶导航，含品牌标识、主导航链接与清晰的当前位置提示；页脚 SHALL 使用分层版式保留既有权威站外链，并保持移动端菜单可用。

#### Scenario: 滚动页面时导航保持可用

- **WHEN** 访客在桌面视口向下滚动页面
- **THEN** 深色品牌导航吸顶显示，主导航链接始终可点击

#### Scenario: 导航视觉升级不改变跳转目标

- **WHEN** 访客点击任一主导航或页脚外链
- **THEN** 跳转目标与升级前一致，外链仍带 `rel="noopener noreferrer"`
```

## openspec/changes/visual-design-system-and-shell/specs/site-shell/spec.md

- Source: openspec/changes/visual-design-system-and-shell/specs/site-shell/spec.md
- Lines: 1-24
- SHA256: 29467eac739bffcb5ee4a3c4834e639b4703a9e798fd2deb010af1ced603a21f

```md
## MODIFIED Requirements

### Requirement: 首页展示站点定位

系统 SHALL 在首页展示站点定位说明与评测罗盘预告区，明确本站为「中文 AI 购物助手评测知识与评测内容平台」，并以主视觉 Hero、数据概览带与图文卡片等编辑部版式呈现，形成清晰的视觉层次与图文结合信息。

#### Scenario: 访客首次访问首页

- **WHEN** 访客访问站点根路径
- **THEN** 页面展示带主视觉图形的 Hero、站点定位说明与评测罗盘预告区

#### Scenario: 首页内容非空时的视觉呈现

- **WHEN** 数据库中有已发布内容
- **THEN** 首页以带封面图形的图文卡片呈现内容，而非纯文本列表

### Requirement: 内容为空时展示空态而非报错

系统 SHALL 在任意内容列表为空时渲染带图形示意与明确引导的空态提示，不得抛出异常或渲染空白页。

#### Scenario: 数据表为空时访问首页

- **WHEN** 数据库中无任何内容记录时访客访问首页
- **THEN** 页面正常渲染并展示带视觉图形的空态提示，且 HTTP 状态码为 200
```

## openspec/changes/visual-design-system-and-shell/specs/visual-design-system/spec.md

- Source: openspec/changes/visual-design-system-and-shell/specs/visual-design-system/spec.md
- Lines: 1-38
- SHA256: 619fe68761a95d323a7d9bdab6936e7873259a8ad6f2bf394b0092d83a556f81

```md
## ADDED Requirements

### Requirement: 全站统一「前沿数据编辑部」设计 token

系统 SHALL 在 Tailwind 主题配置中定义统一的设计 token，包含深墨蓝主色、靛蓝/青绿/琥珀/珊瑚强调色、中性表面色、字体尺度、圆角、阴影与渐变，且所有页面 SHALL 仅使用这套 token，不得退回纯黑白灰默认样式。

#### Scenario: 全站使用统一色板

- **WHEN** 访问首页与任一二级页面
- **THEN** 页面呈现一致的品牌色、强调色与层级表面，非纯黑白文本排布

#### Scenario: 文本与背景对比度达标

- **WHEN** 检查正文、标签与按钮的文本色与背景色组合
- **THEN** 对比度满足 WCAG AA（正文 ≥ 4.5:1，大字 ≥ 3:1）

### Requirement: 图文结合卡片与本地 SVG 封面

系统 SHALL 提供可复用的图文卡片与本地 SVG/渐变封面组件，封面按内容维度或 slug 确定性生成，附可访问名称，不依赖外部图片 CDN。

#### Scenario: 内容列表呈现图文卡片

- **WHEN** 首页或列表页展示已发布内容
- **THEN** 每条卡片包含图形封面、标题、摘要与分类视觉标识，而非纯文字行

#### Scenario: 封面资源离线可用

- **WHEN** 在无外网环境下渲染封面组件
- **THEN** SVG/渐变封面正常显示且带有 `role="img"` 与描述性 `aria-label`

### Requirement: 响应式与可访问性基线

系统 SHALL 在桌面与移动视口提供无横向溢出的响应式布局，并保持键盘可达与语义化标签。

#### Scenario: 移动视口访问任意页面

- **WHEN** 访客以 375px 宽度访问首页与二级页面
- **THEN** 布局自适应单列、无横向滚动、导航与主要操作可达
```

