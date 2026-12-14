## 1. 评测概念单一真相源

- [x] 1.1 新增 `lib/evaluation-concepts.ts`：定义 `EvaluationConcept` 类型（id/name/category/summary/body）与四类分类枚举（benchmark/rubric/methodology/statistics），导出概念数组与按分类分组工具函数
- [x] 1.2 填入 4 类概念内容：评测集（构成/代表性/contamination 污染）、Rubrics 评分细则（量规定义/等级描述/与评分口径关系）、评测方法论（人工 vs 自动 / A-B 盲测 / LLM-as-Judge / 打分校准）、指标与统计（置信区间/样本量/显著性/加权总分），每类至少 2 个概念
- [x] 1.3 新增 `tests/lib/evaluation-concepts.test.ts`：验证四类齐备、每类至少一概念、id 唯一、字段完整

## 2. 知识库概念词条 seed

- [x] 2.1 在 `scripts/seed-data.ts` 基于概念真相源生成概念类 `SEED_WIKI_CONCEPTS`：slug 用 `concept-<id>`，填 `term`/`method` 标签与 body，标注 `aiGenerated=true` + `dataDate` + `source` + `demo=false`，并入 `SEED_WIKI` 汇总
- [x] 2.2 扩展 `tests/scripts/seed-data.test.ts`：断言概念词条存在、标注齐全、`shouldAutoPublish` 判定为 published

## 3. 修复知识库默认筛选

- [x] 3.1 修改 `app/wiki/wiki-browser.tsx`：`WIKI_SCENARIOS` 增加「全部」选项并设为默认，默认 `scenario=''` 不按单一场景过滤
- [x] 3.2 扩展 `tests/lib/wiki-filters.test.ts`：验证空场景筛选时返回全部词条（含无 scenario 标签的概念词条）

## 4. 罗盘与方法论页概念展示

- [x] 4.1 新增可复用组件 `components/content/concept-section.tsx`：按四类分组渲染概念卡片（名称 + 摘要），卡片链接 `/wiki/<concept-slug>`
- [x] 4.2 在首页 `app/page.tsx` 评测罗盘九维度区之后渲染 `<ConceptSection />`
- [x] 4.3 在 `app/methodology/page.tsx` 九维度列表之后渲染同源 `<ConceptSection />`
- [x] 4.4 新增组件测试 `tests/components/concept-section.test.tsx`：验证四类分组渲染、卡片链接正确、与真相源一致

## 5. 数据落地与前台可见

- [x] 5.1 执行 `db:migrate` + `db:seed` 将概念词条写入本地库 `data/totalkai.db`，确认概念词条状态为 published
- [x] 5.2 HTTP 冒烟：standalone 启动后验证 `/wiki` 默认视图含概念词条、`/wiki/concept-<id>` 返回 200 且正文与 AI 标识可见、`/` 与 `/methodology` 含核心概念区块

## 6. 全量验证

- [x] 6.1 运行 lint / typecheck / 全测试 / build 全绿
- [x] 6.2 openspec validate 校验 change 产物合规

<!-- code review: standard 模式，主会话降级审查（环境无 general-purpose subagent）。结论 Ready to merge：无 Critical/Important 问题；概念真相源单一、seed 与组件同源、默认筛选行为契约有测试锁定、HTTP 冒烟实证前台可见。Note：standalone 部署 DATABASE_PATH 须用绝对路径（已在 commit body 记录）。 -->
