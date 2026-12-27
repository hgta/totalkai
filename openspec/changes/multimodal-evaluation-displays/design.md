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
