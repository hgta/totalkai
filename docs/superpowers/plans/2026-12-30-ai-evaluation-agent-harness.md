---
change: ai-evaluation-agent-harness
design-doc: docs/superpowers/specs/2026-12-30-ai-evaluation-agent-harness-design.md
base-ref: d7443d4d5958880d819fb975adf7ec3058e3482e
archived-with: 2027-01-01-ai-evaluation-agent-harness
status: final
---

# AI 评测 Agent 与自建 Harness 实施计划

基线：`d7443d4`（已合并全部四个前序变更及 favicon 基线修复）。语言：简体中文；TypeScript strict；零新增运行时依赖；TDD 先红后绿；每个 Task 独立本地提交。

## Task 1：数据模型与 0004 迁移

- [x] 1.1 在 `lib/db/schema.ts` 新增 `agentModelConnections`、`agentEvalRuns`、`agentEvalRunItems` 及类型导出
- [x] 1.2 新增 `drizzle/0004_ai_eval_agent.sql`、`drizzle/meta/0004_snapshot.json` 与 `_journal.json` 条目 idx 4
- [x] 1.3 在 `lib/db/migrate.ts` 实现 `ensureAgentHarnessTables` 并在 `instrumentation.ts` 调用；补 `tests/lib/db/agent-schema.test.ts`（含既有 journal 断言适配 `[0,1,2,3,4]`）

## Task 2：模型接入网关

- [x] 2.1 实现 `lib/agent/providers.ts`：火山引擎预设、HTTPS/本机地址白名单与 chat completions URL 规范化
- [x] 2.2 实现 `lib/agent/crypto.ts`：AES-256-GCM 加密/解密/掩码，密钥派生自 `SESSION_SECRET`
- [x] 2.3 实现 `lib/agent/validation.ts` 与 `lib/agent/client.ts`（可注入 `fetchImpl`）
- [x] 2.4 新增 `tests/lib/agent/providers.test.ts`、`crypto.test.ts`、`validation.test.ts`、`client.test.ts`

## Task 3：Harness 内核与查询层

- [x] 3.1 实现 `lib/agent/harness.ts`：`executeHarness` 支持 keyword 与 llm-judge 评分、失败隔离与汇总
- [x] 3.2 实现 `lib/agent/queries.ts`：连接 CRUD、归属过滤、运行与明细读写
- [x] 3.3 新增 `tests/lib/agent/harness.test.ts` 与 `queries.test.ts`

## Task 4：Server Actions

- [x] 4.1 实现 `app/agent/actions.ts`：`createConnectionAction`、`deleteConnectionAction`、`testConnectionAction`、`runHarnessAction`、`deleteRunAction`
- [x] 4.2 所有入口 `getCurrentUser()` 鉴权、连接归属校验、密钥掩码输出与 `revalidatePath('/agent')`
- [x] 4.3 新增 `tests/app/agent-actions.test.ts`（含他人连接/运行隔离与无密钥泄露断言）

## Task 5：Agent 控制台与全站 AI 元素

- [x] 5.1 实现 `/agent` 页面与 `components/agent/*`（连接管理、执行台、结果与历史）
- [x] 5.2 导航新增「AI 评测 Agent」入口，首页增加 Agent CTA 与能力带，`/about` 增加模型接入说明
- [x] 5.3 新增 `tests/app/agent-page.test.tsx` 与 `tests/components/agent-console.test.tsx`，同步更新既有导航测试

## Task 6：全量验证与交付

- [x] 6.1 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build` 与 `npx openspec validate` 全绿
- [x] 6.2 复核零新增运行时依赖与保护门禁（publishedOnly / admin session / 官方评分）
- [x] 6.3 推送分支、合并 main 并复核线上部署
