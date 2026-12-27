# Comet Design Handoff

- Change: multimodal-evaluation-displays
- Phase: design
- Mode: compact
- Context hash: 63e048ad9b1090d47e42331c8e9297bc7a731e3ad0696d332d3c1e7aaa40d225

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/multimodal-evaluation-displays/proposal.md

- Source: openspec/changes/multimodal-evaluation-displays/proposal.md
- Lines: 1-29
- SHA256: c7240e46b74edf570a32470936a1a7bd098ae2e742f4f68986033fb05511d0e9

```md
## Why

首页与对比页目前是纯文字条目与裸数字表格（`components/content/compare-table.tsx`），九维度评分、证据链与评测结论之间缺少可扫读的图形、矩阵与图文叙事，读者无法快速形成判断。本变更在保持「仅已发布内容可见、草稿不泄露」的前提下，把评测信息升级为表格 + 图表 + 图文卡的多模态呈现。

## What Changes

- 新增可复用的评测可视化组件：九维度雷达/条形图、横向对比矩阵（带色阶、最优项高亮、移动端横向滚动）、榜单卡片、维度关系图谱与数据故事图文卡。
- 首页基于现有 32 条已发布 wiki 内容生成分类图谱、维度导航与精选图文阅读卡；榜单与助手对比位在草稿未发布期间以明确标注的「示例预览」呈现，不读取任何 draft/in-review 记录。
- 升级 `/compare` 与 `/assistants` 相关的展示容器、`/methodology` 的维度口径可视化；当助手档案与评分发布后，同一套组件直接切换到真实数据，无需再改版式。
- 所有图表与表格提供文本替代说明与键盘可访问性，移动端保持可读；沿用 `EVALUATION_DIMENSIONS` 作为单一口径真相源。

## Capabilities

### New Capabilities
- `multimodal-evaluation-displays`: 评测数据可视化、对比矩阵、榜单与图文叙事组件及示例预览口径

### Modified Capabilities
- `assistant-comparison`: 横向对比从裸数字表升级为可视化矩阵（含色阶与示例预览约束）
- `evaluation-concepts`: 维度与方法论内容增加图文与图形化呈现要求

## Impact

- 新增 `components/visuals/` 下 SVG 图表与矩阵组件，改造 `components/content/compare-table.tsx`、`components/content/concept-section.tsx`、`app/page.tsx`、`app/compare/page.tsx`、`app/methodology/page.tsx`。
- 不发布草稿、不改 `publishedOnly()` 门禁、不改 `EVALUATION_DIMENSIONS` 评分口径、不新增数据库表。
- 依赖 `visual-design-system` 的设计 token 与图文卡片基础组件。

## 不拆分说明（承接拆分预检）

本变更聚焦「只读评测数据的多模态展示」，与身份/互动写操作完全分离，可独立验证「草稿不外泄 + 图表可读」。
```

## openspec/changes/multimodal-evaluation-displays/design.md

- Source: openspec/changes/multimodal-evaluation-displays/design.md
- Lines: 1-35
- SHA256: 53dfbea00606dcbcd5958fcceb54bc892f1d24b6ff516d3c172573bf63d89479

```md
## Context

`components/content/compare-table.tsx` 是纯数字表格，首页仅展示维度名称与文本条目。当前仅 32 条 wiki 已发布；6 份助手档案、3 篇文章与 54 条评分均为 `draft`（demo）。`lib/evaluation-dimensions.ts` 是九维度单一真相源，`lib/queries.ts` 的 `publishedOnly()` 是前台唯一门禁。

## Goals / Non-Goals

**Goals:**
- 建立可复用的 SVG 图表与矩阵组件族（雷达/条形、对比矩阵、榜单卡、维度图谱、图文数据故事卡）
- 首页与 `/compare`、`/methodology` 在不触碰草稿的前提下呈现多模态评测信息
- 草稿一旦按审核流程发布，同一组件直接渲染真实数据

**Non-Goals:**
- 不发布任何草稿、不放宽 `publishedOnly()` 门禁
- 不修改官方评分口径、不新增数据库表、不引入图表库依赖

## Decisions

1. **手写轻量 SVG 组件而非引入 Recharts/ECharts**：评测维度固定 9 项、数据结构稳定，手写 SVG 雷达/条形/色阶矩阵不足 300 行，零新依赖、SSR 友好、可精确控制可访问性。备选：图表库 → 增加 bundle 与 hydration 成本，且本项目无复杂交互图表诉求。
2. **「示例预览」与真实数据双通道显式分离**：展示层从查询层接收 `published` 数据；当已发布助手不足 2 个时，榜单/对比位渲染静态示例预览组件，带醒目「示例预览 · 非真实评测结论」徽标，与 `demo=true` 标注一致。示例数据集中在 `lib/sample-preview.ts`，绝不写入 `content_items` 或 `assistant_scores`。
3. **色阶映射九维度 0–100 分**（与 `lib/score-utils.ts` 的 `computeAverageScore` 及 `scripts/seed-data.ts` 演示分口径一致）：`<60` / `60–74` / `75–89` / `≥90` 分档使用不同强调色并辅以数值文本，避免仅靠颜色传达信息；表格首列固定、其余列移动端可横向滚动。
4. **图文叙事卡片**：每条精选已发布 wiki 配维度色带、SVG 封面、摘要与关联维度标签，形成「图 + 文 + 数据」统一卡片模板。

## Risks / Trade-offs

- [示例预览被误读为真实榜单] → 组件内强标注 + 链接到 `/about` 说明 + 不进入 sitemap 与官方评分聚合。
- [SVG 图表在无 CSS 环境或打印下不可读] → 所有图形附 `<title>`、文本标签与表格/列表形式的数据等价物。
- [未来真实助手数量增多时矩阵列宽不足] → 沿用现有 2–4 列上限与横向滚动方案。

## Migration Plan

纯前端组件与页面改造，无数据迁移；新组件可先在首页与对比页灰度启用，回退按文件还原。

## Open Questions

示例预览的具体文案与视觉标注强度在 build 阶段结合页面截图定稿。
```

## openspec/changes/multimodal-evaluation-displays/tasks.md

- Source: openspec/changes/multimodal-evaluation-displays/tasks.md
- Lines: 1-24
- SHA256: 3b77f2c3811984e0d30a8d77b5913c92e27a5fd8c48aae06ce70be94d0b1c5cc

```md
## 1. 可视化组件族（零新依赖）

- [ ] 1.1 新增 `components/visuals/dimension-radar.tsx`：基于 `EVALUATION_DIMENSIONS` 的九维度 SVG 雷达/条形图，含 `<title>` 与数值列表等价物
- [ ] 1.2 新增 `components/visuals/score-matrix.tsx`：带色阶、最优项高亮与数值文本的对比矩阵，移动端首列固定、其余可横向滚动
- [ ] 1.3 新增 `components/visuals/ranking-card.tsx` 与 `components/visuals/dimension-map.tsx`：榜单卡片与维度关系图谱
- [ ] 1.4 新增 `components/visuals/data-story-card.tsx`：封面图 + 数据指标 + 摘要的图文叙事卡

## 2. 示例预览与草稿隔离

- [ ] 2.1 新增 `lib/sample-preview.ts` 静态示例数据，仅在已发布助手不足 2 个时供版式预览，不写入任何内容表
- [ ] 2.2 所有示例位强制渲染「示例预览 · 非真实评测结论」徽标并链接 `/about`，不进入 sitemap 与官方评分聚合
- [ ] 2.3 补充测试：草稿助手/评分存在时前台可视化不读取其标题与分数，发布后自动切换到真实数据

## 3. 页面接入

- [ ] 3.1 重构 `components/content/compare-table.tsx` 与 `app/compare/page.tsx`，接入可视化矩阵与示例预览
- [ ] 3.2 升级 `app/page.tsx`：基于 32 条已发布 wiki 构建分类图谱、维度可视化与精选图文数据故事卡
- [ ] 3.3 升级 `app/methodology/page.tsx` 与 `components/content/concept-section.tsx`：维度口径图形化呈现，保持与首页同源
- [ ] 3.4 升级 `app/assistants/page.tsx` 与 `[slug]/page.tsx` 的展示容器，使发布后无需改版式即可显示雷达与榜单

## 4. 验证与回归

- [ ] 4.1 补充组件/查询测试覆盖色阶、数值等价物、草稿隔离与示例预览标注
- [ ] 4.2 运行 `npm test`、`npm run typecheck`、`npm run lint`，并复核 375px 矩阵横向滚动与图形可访问性
```

## openspec/changes/multimodal-evaluation-displays/specs/assistant-comparison/spec.md

- Source: openspec/changes/multimodal-evaluation-displays/specs/assistant-comparison/spec.md
- Lines: 1-35
- SHA256: a9ce6f4fe547f102ae4f93083621e5afd322c1aaa307999514059c686ddd027e

```md
## MODIFIED Requirements

### Requirement: 横向对比页面

系统 SHALL 提供 `/compare` 页面，通过 `ids` 查询参数接收 2–4 个已发布助手的 slug，以可视化九维度对比矩阵展示各助手评分（含色阶、数值与最优项高亮），并支持从档案页选择助手进入对比；已发布助手不足 2 个时 SHALL 展示明确标注的示例预览与选择引导，不读取草稿记录。

#### Scenario: 带有效参数访问对比

- **WHEN** 访客访问 `/compare?ids=assistant-a,assistant-b`
- **THEN** 系统返回 200 并以可视化矩阵并排展示两个助手的九维度评分

#### Scenario: 参数数量不足

- **WHEN** 访客访问 `/compare` 但 `ids` 参数助手数少于 2
- **THEN** 系统展示带示例预览标注的引导界面提示至少选择 2 个已发布助手，不渲染空矩阵

#### Scenario: 参数数量超限

- **WHEN** 访客传入超过 4 个助手 slug
- **THEN** 系统仅取前 4 个渲染并提示上限，或拒绝并给出明确错误提示

#### Scenario: 参数含未发布或不存在的 slug

- **WHEN** `ids` 中含草稿状态或不存在的助手 slug
- **THEN** 系统忽略该项，仅对比剩余有效已发布助手；若有效项不足 2 则展示引导界面

#### Scenario: 演示数据标注

- **WHEN** 对比矩阵中包含演示评分
- **THEN** 矩阵上显示「演示数据」标识

#### Scenario: 助手无已发布真实评分

- **WHEN** 选中的助手只有 `demo=true` 的草稿评分、没有已发布真实评分
- **THEN** 该助手在矩阵中显示「待真实评测」而非演示分数，或整体展示带「示例预览」标注的空态引导
```

## openspec/changes/multimodal-evaluation-displays/specs/evaluation-concepts/spec.md

- Source: openspec/changes/multimodal-evaluation-displays/specs/evaluation-concepts/spec.md
- Lines: 1-20
- SHA256: b258429dd9bd100e2e8eb7a1d5d3f3cb3383005803070b5925f1c44745248834

```md
## MODIFIED Requirements

### Requirement: 首页罗盘展示核心概念

系统 SHALL 在首页评测罗盘的九维度区之后展示「核心概念」区块，按四类分组呈现带分类视觉标识与图形封面的图文概念卡片（名称 + 摘要），并链接到知识库对应词条；「评测洞察」中的数据故事卡 SHALL 与核心概念卡片共用同一套封面、分类色带与图文卡片视觉语言，且仅指向已发布内容。

#### Scenario: 罗盘可见核心概念

- **WHEN** 访客访问首页
- **THEN** 评测罗盘下方展示核心概念区块，包含四类带图文排布的概念卡片

#### Scenario: 概念卡片链接知识库

- **WHEN** 访客点击罗盘中的概念卡片
- **THEN** 跳转到对应概念词条的 `/wiki/[slug]` 详情页

#### Scenario: 数据故事卡与概念卡同源

- **WHEN** 对比首页「评测洞察」中的数据故事卡与「核心概念」概念卡
- **THEN** 两者使用同一封面与分类色带组件，且数据故事卡仅指向已发布内容
```

## openspec/changes/multimodal-evaluation-displays/specs/multimodal-evaluation-displays/spec.md

- Source: openspec/changes/multimodal-evaluation-displays/specs/multimodal-evaluation-displays/spec.md
- Lines: 1-38
- SHA256: d4835eb2070cb00842b937a2568c40a17df5edc8e9bffb5fcdad61c2778b5a78

```md
## ADDED Requirements

### Requirement: 评测数据可视化组件族

系统 SHALL 提供基于九维度单一真相源的可复用可视化组件，包含维度雷达/条形图、横向对比矩阵、榜单卡片、维度关系图谱与图文数据故事卡，且以色阶与数值文本共同表达评分。

#### Scenario: 已发布数据渲染图表与表格

- **WHEN** 首页与对比页存在可展示的已发布评测数据
- **THEN** 页面同时呈现图形化评分、结构化矩阵表格与图文卡片，且色彩之外有数值文本等价信息

#### Scenario: 九维度口径保持一致

- **WHEN** 对比可视化组件与 `EVALUATION_DIMENSIONS` 常量
- **THEN** 维度数量、顺序与名称完全一致

### Requirement: 示例预览与草稿严格隔离

系统 SHALL 在已发布助手不足 2 个时，以独立「示例预览」组件展示榜单与对比版式，并显著标注「示例预览 · 非真实评测结论」；前台可视化组件 SHALL 只消费 `status=published` 的数据，不得读取草稿或 demo 评分作为真实结论。

#### Scenario: 草稿态助手仍存在时访问首页与对比页

- **WHEN** 6 份助手档案与评分仍为 draft 且访客访问首页或 `/compare`
- **THEN** 页面展示明确标注的示例预览与引导文案，不出现任何草稿标题或草稿分数

#### Scenario: 发布后自动切换到真实数据

- **WHEN** 助手档案与评分经审核变为 published
- **THEN** 同一可视化组件渲染真实已发布数据并移除示例预览标注

### Requirement: 图表与矩阵的可访问性和响应式

系统 SHALL 为每个 SVG 图形提供标题与文字替代说明，对比矩阵在移动视口可横向滚动且表头可读。

#### Scenario: 移动视口查看对比矩阵

- **WHEN** 访客以 375px 宽度查看对比矩阵
- **THEN** 首列维度名称清晰可见，其余列可横向滚动，评分数值不裁切
```

