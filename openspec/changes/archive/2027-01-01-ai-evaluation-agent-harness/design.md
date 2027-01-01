## Context

totalk.ai 已完成视觉地基、多模态展示、社区身份与社区互动四个变更并合并上线，技术栈为 Next.js 15 App Router / React 19 / TypeScript strict / Drizzle + better-sqlite3 / Vitest / Tailwind token，运行时依赖固定为 6 项。现有内容全部是人工录入与审核的静态评测资料，没有调用大模型的执行链路。

## Goals / Non-Goals

**Goals:**

- 登录用户可配置自己的火山引擎方舟订阅或任意 OpenAI 兼容大模型，并实际运行评测。
- 提供可测试、可扩展的自建 harness（用例 → 模型调用 → 评分 → 汇总 → 持久化）。
- 全站视觉与交互明确体现「AI 评测 Agent」定位，沿用「前沿数据编辑部」设计语言。
- 零新增运行时依赖，API Key 不明文出现在前端、日志或公开 RSC 中。

**Non-Goals:**

- 不接入真实计费/订阅代付，不代管用户火山引擎账号。
- 不替换或污染已有的官方 `assistant_scores`、榜单与对比矩阵；Agent 运行结果独立存储。
- 不做流式 SSE 长连接、分布式队列或异步任务Worker；单次 Server Action 内同步执行并有超时上限。
- 不新增运行时 npm 依赖。

## Decisions

1. **方案 A：零新依赖 + Node 内置能力**
   - 使用全局 `fetch` 调 OpenAI 兼容 `/chat/completions`，`AbortSignal.timeout` 控制单次超时；`node:crypto` 的 AES-256-GCM 加密 API Key，密钥来自 `SESSION_SECRET`。
   - 备选：引入官方 Volcengine SDK / OpenAI SDK / LangChain → 会扩大依赖面并触发 POM/依赖门禁，拒绝。

2. **火山引擎预设 + OpenAI 兼容通用通道**
   - `volcengine` 预设默认 `https://ark.cn-beijing.volces.com/api/v3`，用户填写 API Key 与模型名或 Endpoint ID（`ep-...`）；`openai-compatible` 可填任意 HTTPS base URL、模型名与 API Key。
   - 仅允许 `https:` 或本机开发 `http://localhost|127.0.0.1`，禁止其他明文 HTTP，降低密钥泄露与 SSRF 风险。

3. **连接归属与密钥隔离**
   - `agent_model_connections` 带 `owner_user_id`（可空 = 管理员创建的平台共享连接）；查询严格按 `owner_user_id = 当前用户 OR owner_user_id IS NULL`。
   - 数据库仅存 `api_key_cipher`；所有对外模型（View / Server Action 返回值）只暴露 `apiKeyMask`（如 `****abcd`）与状态，不返回密文或明文。

4. **Harness 纯函数内核 + 可注入依赖**
   - `lib/agent/harness.ts` 导出 `executeHarness(input, deps)`，`deps` 含 `fetchImpl` 与 `now`，不直接读库或环境变量，便于无网络 TDD。
   - 评测用例：`{ title, prompt, rubric, expectedKeywords }`；评分方式 `keyword`（关键词命中率 0-100，确定性）或 `llm-judge`（由模型输出 JSON `{score, reason}`，解析失败记 `unscored` 并保留原始回答）。
   - 汇总：`total`、`completed`、`failed`、`passRate`（≥60 视为通过）、`averageScore`、`totalDurationMs`、`totalTokens` 与逐条明细。

5. **数据库与迁移**
   - 新增 `agent_model_connections`、`agent_eval_runs`、`agent_eval_run_items` 三表，沿用 text 主键与 integer 毫秒时间戳；`0004_ai_eval_agent.sql` + Drizzle snapshot/journal，启动期 `ensureAgentHarnessTables` 幂等补表。
   - 运行记录按 `user_id` 归属，仅本人可读写；连接或运行记录删除采用物理删除本人记录（与社区互动表一致）。

6. **页面与全站 AI 元素**
   - `/agent` 为登录可见的 Agent 控制台：连接管理（火山引擎一键预设 / 自定义端点 / 连通性测试）、评测执行台（连接 + 评分方式 + 用例编辑 + 运行）、结果与历史面板。
   - 导航新增「AI 评测 Agent」入口，首页 Hero CTA 与「Agent 能力带」，`/about` 新增模型接入与 harness 口径。

## Risks / Trade-offs

- [风险] 用户填入无效端点或密钥导致请求失败 → 缓解：`testConnectionAction` 明确返回 HTTP 状态与可读错误，运行明细记录 `error` 且不中断其他用例。
- [风险] 外部模型响应慢或挂起 → 缓解：单次调用 30s 超时，单次运行最多 8 条用例，总耗时有上限。
- [风险] LLM 裁判返回非法 JSON → 缓解：解析失败降级 `unscored`，保留原始回答与失败原因，不影响通过率计算口径。
- [风险] 密钥泄露 → 缓解：AES-256-GCM 加密、掩码输出、公开页面与日志禁止输出密钥原文，端到端测试断言。

## Migration Plan

1. 合并后由 `instrumentation.ts` 在启动时执行 `0004` 迁移与 `ensureAgentHarnessTables`（幂等）。
2. 部署脚本的健康检查沿用 `/api/health`，迁移或补表失败会触发回滚。
3. 回滚软链接到旧版本即可；新增三张表对旧代码无影响。

## Open Questions

- 火山引擎订阅的具体 API Key 与 Endpoint ID 由用户在 `/agent` 自行填写，不在仓库或环境变量中硬编码。
