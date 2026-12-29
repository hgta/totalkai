# Brainstorm Summary

- Change: multimodal-evaluation-displays
- Date: 2026-12-27

## 确认的技术方案

方案 A：纯服务端 SVG 可视化组件族 + 统一展示视图模型 + 单一 `preview` 开关，零新增依赖。

- **架构与数据流**：`lib/visual-data.ts` 定义 `VisualSeries { label, scores: Record<string, number | null> }` 与 `buildVisualData(...)`，把查询层结果或 `lib/sample-preview.ts` 静态示例统一为组件输入；缺失分保留 `null` 显示「—」，不补零。查询层仅用 `publishedOnly()` 系列函数；展示层显式 `preview: boolean` 驱动共享 `PreviewBadge`（「示例预览 · 非真实评测结论」+ `/about` 链接）；示例数据为纯静态常量，不导入数据库模块。`publishedAssistants.length >= 2 && 存在非 demo 已发布评分` 时走真实通道，否则走示例预览通道，发布后自动切换。所有组件从 `EVALUATION_DIMENSIONS` 读取维度 id、名称与顺序。
- **示例预览口径**：静态虚构示例数据 + 强标注，渲染完整雷达/矩阵/榜单版式，虚构助手名中性且不与 6 份草稿档案同名，绝不读取 draft/in-review 记录。
- **组件边界**：`dimension-radar.tsx`（九维度 0–100 归一 SVG 雷达，1–4 序列，`<title>`/`<desc>` + 图例 + 数值列表等价物）；`score-matrix.tsx`（`<table>` 语义，色阶 `<60`/`60–74`/`75–89`/`≥90` + 每行「最优」文字标记，首列 sticky、其余横向滚动，单元格始终显示数值）；`ranking-card.tsx`（按均分排序，显示名次/均分/最优维度，示例态带 `PreviewBadge`）；`dimension-map.tsx`（中心主题放射至九维度的 SVG 图谱，`<title>` + 文本列表，节点链接 `/wiki?dimension=<id>`）；`data-story-card.tsx`（`CoverArt` + 数据指标 + 摘要 + 色带，复用 `EditorialCard` 的整卡热区）。颜色全部来自 `tailwind.config.ts` 的 `theme.extend`，色块不单独传达分数。
- **页面接入**：首页九维度罗盘之后、核心概念之前插入「评测洞察」主区（示例雷达 + 示例榜单 + 3 张真实已发布内容的 `DataStoryCard`）；`/compare` 用 `ScoreMatrix` 替换裸表并保留 `parseCompareIds` 与提示，不足 2 个已发布助手时展示示例矩阵 + 引导；`/methodology` 九维度列表前加 `DimensionMap`；`/assistants` 与 `[slug]` 收敛到编辑部 token，详情页有真实已发布评分时显示 `DimensionRadar`，demo 仍显示「演示数据」/「待真实评测」。

## 关键取舍与风险

- 示例预览误读为真实榜单 → 强标注 + `/about` 链接 + 不进 sitemap 与官方评分聚合。
- SVG 无 CSS/打印不可读 → `<title>`/`<desc>` + 数值文本等价物 + 表格/列表结构。
- 375px 矩阵列宽不足 → 首列 sticky、其余横向滚动，数值不裁切。
- 分制冲突 → 采用代码真实 0–100 口径，修正 OpenSpec `design.md` 的「0–5 分」表述。

## 测试策略

- 单测：`lib/visual-data.ts` 分档/归一化/最优项/缺失值；`lib/sample-preview.ts` 九维度完整且不与草稿同名。
- 组件测试：5 类组件 `<title>`/数值等价物、`PreviewBadge` 与 `/about` 链接、九维度顺序同源、sticky 首列与横向滚动、AA token 与整卡热区。
- 草稿隔离回归：含 6 份草稿档案 + 54 条 demo 评分的库副本上，首页与 `/compare` 不出现草稿标题与分数；模拟发布 2 个助手后自动切换真实通道并移除示例标注。
- 视觉回归：1280×800 与 375×812 复核，矩阵横向滚动无裁切；`npm test`、`typecheck`、`lint`、`build` 全绿。

## Spec Patch

1. `openspec/changes/multimodal-evaluation-displays/design.md`：「色阶映射九维度 0–5 分」→「色阶映射九维度 0–100 分（与 `computeAverageScore` 及 seed 演示分一致）」。
2. `openspec/changes/multimodal-evaluation-displays/specs/evaluation-concepts/spec.md`：「首页罗盘展示核心概念」已由归档变更写入主 spec，本变更改为「数据故事卡与概念卡同源图文」增量要求，避免归档时重复条款。
