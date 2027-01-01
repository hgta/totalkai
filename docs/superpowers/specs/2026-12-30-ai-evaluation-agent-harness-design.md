---
comet_change: ai-evaluation-agent-harness
role: technical-design
canonical_spec: openspec
status: final
archived-with: 2027-01-01-ai-evaluation-agent-harness
status: final
---

# AI 评测 Agent 与自建 Harness 技术设计

- 关联变更：`ai-evaluation-agent-harness`
- 归属空间：totalk.ai（平台级能力 + 用户私有运行数据）
- 输出语言：简体中文

## 1. 目标与边界

把 totalk.ai 从静态评测内容发布与社区讨论站点升级为可运行的 AI 评测 Agent 平台：用户配置自己的火山引擎方舟订阅或任意 OpenAI 兼容大模型，在自建 harness 中执行评测用例、自动评分并回看历史。

非目标：不代管订阅与计费；不污染官方 `assistant_scores`、榜单与对比矩阵；不引入流式 SSE 或分布式队列；不新增运行时 npm 依赖。

## 2. 数据模型（0004 增量迁移）

| 表 | 核心字段 | 归属与约束 |
|---|---|---|
| `agent_model_connections` | `id`、`owner_user_id`（空=平台共享）、`name`、`provider_type`（`volcengine` / `openai-compatible`）、`base_url`、`model_id`、`api_key_cipher`、`api_key_mask`、`status`、`last_checked_at`、`last_error`、`created_at`、`updated_at` | `owner_user_id` 关联 `community_users.id` ON DELETE CASCADE；用户查询 `owner_user_id = 本人 OR IS NULL` |
| `agent_eval_runs` | `id`、`user_id`、`connection_id`、`connection_name`、`scoring_mode`（`keyword` / `llm-judge`）、`status`、`total`、`completed`、`failed`、`pass_rate`、`average_score`、`total_duration_ms`、`total_tokens`、`created_at` | 仅本人可见；按 `user_id, created_at` 建索引 |
| `agent_eval_run_items` | `id`、`run_id`、`case_index`、`title`、`prompt`、`model_output`、`score`、`passed`、`reason`、`error`、`duration_ms`、`prompt_tokens`、`completion_tokens` | 关联 `agent_eval_runs.id` ON DELETE CASCADE |

`instrumentation.ts` 启动时调用 `ensureAgentHarnessTables(db)`，使用 `CREATE TABLE IF NOT EXISTS` 与 `CREATE INDEX IF NOT EXISTS`，无 DML。

## 3. 模块设计

- `lib/agent/providers.ts`：`VOLCENGINE_ARK_BASE_URL`、`PROVIDER_PRESETS`、`normalizeBaseUrl(url)`（仅允许 https 或 localhost/127.0.0.1，规范化尾部 `/`）、`resolveChatCompletionsUrl(baseUrl)`。
- `lib/agent/crypto.ts`：`encryptApiKey(key)` / `decryptApiKey(cipher)` / `maskApiKey(key)`，AES-256-GCM，密钥由 `SESSION_SECRET` 经 SHA-256 派生，密文格式 `v1:<ivHex>:<tagHex>:<cipherHex>`；掩码仅保留末 4 位。
- `lib/agent/validation.ts`：`parseConnectionInput`、`parseEvalCaseInput`、`parseRunInput`，限制 baseUrl、模型名、用例数量（1–8）、关键词数量与文本长度。
- `lib/agent/client.ts`：`chatCompletion({ baseUrl, apiKey, model, messages, timeoutMs }, deps)`，调用 OpenAI 兼容 `/chat/completions`，解析 `choices[0].message.content` 与 `usage`；`fetchImpl` 与 `now` 可注入。
- `lib/agent/harness.ts`：`executeHarness(input, deps)`：逐条调用模型；`keyword` 模式按预期关键词命中率给 0–100 分（≥60 通过）；`llm-judge` 模式解析裁判 JSON `{score, reason}`，非法输出记 `unscored`；单条失败记录 error 并继续；汇总通过率、平均分、耗时与 token。
- `lib/agent/queries.ts`：连接 CRUD、按归属过滤、运行与明细查询、删除本人记录。
- `app/agent/actions.ts`：文件级 `'use server'`，全部入口先 `await getCurrentUser()` 且未登录返回明确错误；`createConnectionAction` / `deleteConnectionAction` / `testConnectionAction` / `runHarnessAction` / `deleteRunAction`。
- `app/agent/page.tsx`、`components/agent/*`：Agent 控制台、连接表单、运行表单、结果与历史面板；仅使用 `theme.extend` token，交互式组件标 `'use client'`，服务端读取与密钥解密不进入客户端 bundle。

## 4. 页面与 AI 元素

- 导航新增 `{ href: '/agent', label: 'AI 评测 Agent' }`（桌面端与移动端一致）。
- 首页 Hero 增加「进入 AI 评测 Agent」CTA 与「Agent 能力带」（模型接入 / Harness 执行 / 智能裁判 / 运行复盘）。
- `/about` 新增「AI 评测 Agent 与模型接入说明」：火山引擎与自定义 OpenAI 兼容端点、密钥加密与掩码、独立运行记录不计入官方评分。

## 5. 安全与测试策略

- API Key 仅以密文入库，任何 Server Action 返回值与 RSC 输出仅含掩码；测试断言页面与 JSON 不含完整密钥或密文。
- 归属校验：用户 A 不能读取、测试或删除用户 B 的连接与运行；共享连接只读。
- 地址白名单：拒绝外部明文 http 与非 http(s) 协议；测试请求错误不输出密钥原文。
- TDD 测试覆盖：`tests/lib/agent/providers.test.ts`、`crypto.test.ts`、`validation.test.ts`、`client.test.ts`、`harness.test.ts`、`queries.test.ts`、`tests/app/agent-actions.test.ts`、`tests/app/agent-page.test.tsx`、`tests/components/agent-console.test.tsx`；全部以可注入 fetch 完成，无真实外网调用。
- 零新增运行时依赖，保持 `package.json` 的 6 项基线不变。

## 6. 风险与缓解

- 外部模型不可用 → 连接测试与运行明细返回可读错误，不中断其余用例。
- LLM 裁判输出非法 JSON → 降级 `unscored` 并保留原始回答。
- 长响应阻塞 → 单次请求 30s 超时，单次运行上限 8 条用例。

## 7. Spec Patch

对应 delta spec：`agent-model-gateway`、`agent-evaluation-harness`、`agent-console` 与 `site-navigation`（MODIFIED）。归档后合并入主 spec。
