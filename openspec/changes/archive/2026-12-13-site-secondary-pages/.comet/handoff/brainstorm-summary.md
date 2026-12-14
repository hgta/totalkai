# Brainstorm Summary

- Change: site-secondary-pages
- Date: 2026-12-13
- Status: 设计已确认（用户逐段确认 3/3 + 4 项深度决策 + 方案选型 A）

## 确认的技术方案

一次性完整交付（方案 A）：11 路由 + 5 张表 + 组件库 + 轻量审核 + seed 脚本 + SEO，同一 change 交付。

四个深度决策：
- **存储**：全部内容存 SQLite 扩展表（content_items + wiki_entries/assistant_profiles/review_articles + assistant_scores），seed INSERT 草稿走现有审核。
- **审核与正文**：①A 轻量审核后台（列草稿→看详情→一键提交审核→发布，无富文本编辑）；②B 正文存 Markdown 子集，自写安全渲染器（白名单 h2/h3/ul/li/strong/a[http]，其余转义），不引入新依赖。
- **评分结构**：C 规范化评分表 `assistant_scores(assistant_id, dim_id, score, evidence)`，一维一行，dim_id 与 wiki/methodology 共享。
- **演示数据边界**：A 稳妥策略——seed 全部草稿 + `demo=true`；仅专业 wiki（方法论/术语/场景指南）经审核发布；助手评分档案与横评文章留草稿，前台空态「待真实评测」。

九维度常量提取到 `lib/evaluation-dimensions.ts` 作单一真相源。

## 关键取舍与风险

- 取舍：公共基表+扩展表（vs 单宽表）— slug/审核/sitemap 统一；规范化评分表（vs 九列/JSON）— 维度变更最稳；自写 MD 渲染（vs 引库）— 零新依赖 + 可控 XSS；假分数不发布 — 可信度优先。
- 风险：Markdown 渲染 XSS → 白名单转义；外链失效 → 实施前逐个验证；demo 数据误发 → demo 标记 + 前台过滤 + 空态；seed 重复 → 固定 slug upsert。

## 测试策略

- 单元：筛选逻辑、/compare 参数校验（2-4 边界）、草稿 404、sitemap 收录、Markdown 白名单转义。
- 组件：评分卡/对比表 demo 标注、空态「待真实评测」。
- 冒烟：11 路由 200、草稿 404、4 外链可达、npm test / typecheck / build 全绿。

## Spec Patch

1. `content-repository`：元数据新增 `demo` 字段。
2. `assistant-profiles` + `assistant-comparison`：新增「演示数据默认草稿、前台空态」验收场景。
3. `evaluation-knowledge-base`：明确 wiki 可发布，评分/横评留草稿。
4. `proposal.md`：修订「27 条经审核发布」→「专业 wiki 发布、假分数留草稿」。
