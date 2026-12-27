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
