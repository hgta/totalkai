---
comet_change: multimodal-evaluation-displays
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-27-multimodal-evaluation-displays
status: final
---

# 评测数据多模态展示 · 技术设计

## 1. 目标与边界

在 `visual-design-system-and-shell` 已落地的「前沿数据编辑部」token 与本地 SVG 封面基础上，把九维度评分、对比矩阵、榜单与图文叙事从纯文字/裸数字表升级为可扫读的多模态呈现。

- **硬边界**：不改 `lib/db/schema.ts`、不改 `lib/queries.ts` 的 `publishedOnly()`、不发布 6 份草稿助手档案 / 3 篇文章 / 54 条 demo 评分、不改 `EVALUATION_DIMENSIONS` 口径、不新增运行时依赖、不新增数据库表。
- **分制口径**：沿用代码真实 **0–100 分**（`lib/score-utils.ts` 的 `computeAverageScore` 校验 `0 <= score <= 100`，`scripts/seed-data.ts` 演示分 63–89），并同步修正 OpenSpec `design.md` 中「0–5 分」表述。

## 2. 架构与数据流

```
lib/queries.ts (publishedOnly)
        │                         lib/sample-preview.ts (纯静态常量，不导入 db)
        ▼                                   │
VisualSeries[] ───────────► lib/visual-data.ts ◄─────────┘
                                   │  preview: boolean
                                   ▼
              components/visuals/* 服务端 SVG / 表格组件族
                                   │
                                   ▼
        首页「评测洞察」 / /compare / /methodology / /assistants
```

- **统一视图模型**（`lib/visual-data.ts`）：
  - `VisualSeries { label: string; scores: Record<string, number | null> }`
  - `buildVisualData(series, { preview })` 负责从查询行或示例常量提取九维度分值、归一化到 0–100、计算区间档位与每行最优项；缺失分保留 `null`，渲染为「—」而非补零。
  - `scoreBand(score)`：`<60` 珊瑚 / `60–74` 琥珀 / `75–89` 靛蓝 / `≥90` 青绿；分数始终以文本输出，色块仅作辅助。
- **通道切换判据**：仅当 `publishedAssistants.length >= 2` 且存在非 `demo` 的已发布评分时走真实通道；否则走示例预览通道。助手档案经审核发布后，同一组件自动切换到真实数据且不改版式。
- **草稿隔离双保险**：查询层只调用现有 `publishedOnly()` 系列函数；展示层显式接收 `preview: boolean`，由共享 `PreviewBadge` 强制渲染「示例预览 · 非真实评测结论」与 `/about` 链接。示例助手使用中性虚构名，绝不读取或复刻草稿档案标题与分数；示例位不进入 sitemap 与官方评分聚合。
- **九维度单一真相源**：所有组件按 `EVALUATION_DIMENSIONS` 的 id、名称与顺序渲染，禁止本地维度常量；`DIMENSION_BY_ID` 用于按 `dimId` 查找。

## 3. 组件边界（`components/visuals/`）

全部为 React Server Component（无 `'use client'`），颜色从 `tailwind.config.ts` 的 `theme.extend` 读取，复用 `CoverArt` 的配置读取模式；文本色严格遵循已归档的 AA 对比度守护。

| 组件 | 输入 | 职责 | 可访问性与响应式 |
| --- | --- | --- | --- |
| `dimension-radar.tsx` | `series: VisualSeries[]`、`title` | 九维度 SVG 雷达（0–100 归一半径，1–4 序列叠加，半透明填充 + 描边区分） | `<title>`/`<desc>` + 图例 + 九维度数值列表等价物 |
| `score-matrix.tsx` | `series: VisualSeries[]`、`preview` | `<table>` 语义对比矩阵，色阶分档 + 每行「最优」文字标记 | 首列维度名 sticky、其余 `overflow-x-auto`；单元格始终显示数值，`preview` 时带 `PreviewBadge` |
| `ranking-card.tsx` | `series: VisualSeries[]`、`preview` | 按平均分降序的榜单卡，显示名次、均分与最优维度 | 示例态强制 `PreviewBadge`；均分与名次有文本等价物 |
| `dimension-map.tsx` | 无（读取 `EVALUATION_DIMENSIONS`） | 中心「购物助手评测」放射至九维度的 SVG 关系图谱，节点按主题着色 | `<title>` + 九维度文本列表；节点为链接至 `/wiki?dimension=<id>` 的 ≥44px 热区 |
| `data-story-card.tsx` | `href, title, summary, category, metric, seed, tone` | `CoverArt` 封面 + 数据指标 + 摘要 + 分类色带的图文叙事卡 | 复用 `EditorialCard` 的 `relative` + `after:absolute after:inset-0` 整卡热区与 `text-ink-inverse` 语义 |

## 4. 页面接入与顺序

1. **首页**（`components/home/editorial-home.tsx` + `app/page.tsx`）：在九维度罗盘之后、核心概念之前插入「评测洞察」主区——示例雷达 + 示例榜单 + 3 张来自 `items` 前 3 条真实已发布内容的 `DataStoryCard`；无已发布内容时该子区留空或显示图形空态，不改变首页数据概览带 9 / publishedCount / 4 的动态口径。
2. **`/compare`**（`app/compare/page.tsx` + `components/content/compare-table.tsx`）：以 `ScoreMatrix` 替换裸数字表（保留 `CompareTable` 的表格语义与 `EVALUATION_DIMENSIONS` 顺序）；保留 `parseCompareIds`、截断与忽略提示；有效已发布助手不足 2 个时渲染 `lib/sample-preview.ts` 示例矩阵 + `PreviewBadge` + `/assistants` 选择引导，不渲染空矩阵。
3. **`/methodology`**（`app/methodology/page.tsx`）：九维度口径列表前增加 `DimensionMap` 总览，保留 `CriteriaCard` 与 `ConceptSection` 的具体口径与顺序。
4. **`/assistants` 与 `/assistants/[slug]`**：`AssistantCard`、`ScoreCard`、`EvidenceCard` 及两页容器从旧 slate 色板收敛到编辑部 token；详情页在有真实已发布评分时显示 `DimensionRadar`，`demo` 档案仍显示「演示数据」/「待真实评测」；`generateMetadata` 与 `notFound()` 语义不变。

## 5. 兼容性与风险处置

- **示例预览被误读为真实榜单** → `PreviewBadge` 强标注 + `/about` 链接 + 静态常量与数据库完全隔离 + 不进入 sitemap。
- **无 CSS / 打印下 SVG 不可读** → 每个 SVG 附 `<title>`/`<desc>`，并始终提供数值列表或表格等价物。
- **375px 矩阵列宽不足** → 首列 sticky、其余横向滚动，单元格最小宽度保证数值不裁切。
- **未来真实助手数量增长** → 沿用 `/compare` 2–4 列上限与横向滚动；雷达支持最多 4 序列。
- **归档重复条款** → `evaluation-concepts` delta 的「首页罗盘展示核心概念」已由归档变更写入主 spec，本次仅增量要求「数据故事卡与概念卡同源图文」。

## 6. 测试策略

- **纯函数单测**：`lib/visual-data.ts` 的分档边界（59/60/74/75/89/90）、归一化、最优项并列与缺失值处理；`lib/sample-preview.ts` 九维度齐全且不含草稿档案标题。
- **组件测试**：5 类组件 `<title>`/`<desc>`、数值与列表等价物、`PreviewBadge` 与 `/about` 链接、九维度顺序与 `EVALUATION_DIMENSIONS` 一致、sticky 首列与 `overflow-x-auto`、AA token 与整卡热区。
- **草稿隔离回归**：在含 6 份草稿档案 + 54 条 demo 评分的库副本上渲染首页与 `/compare`，断言不出现草稿标题与分数；模拟发布 2 个助手后断言自动切换真实通道并移除示例标注。
- **视觉回归与门禁**：1280×800 与 375×812 复核矩阵横向滚动与图形可读性；`npm test`、`npm run typecheck`、`npm run lint`、`npm run build` 全绿。

## 7. Spec Patch

1. `openspec/changes/multimodal-evaluation-displays/design.md`：「色阶映射九维度 0–5 分」修正为「0–100 分」，与 `computeAverageScore` 和 seed 演示分口径一致。
2. `openspec/changes/multimodal-evaluation-displays/specs/evaluation-concepts/spec.md`：「首页罗盘展示核心概念」增量补充「数据故事卡与概念卡同源图文」，避免归档时与主 spec 重复且明确新增要求。
