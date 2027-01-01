# Comet Design Handoff

- Change: ai-evaluation-agent-harness
- Phase: design
- Mode: compact
- Context hash: ce1c6254b02602bc12f9131c109a332991a954356b869337b498f84147d4498f

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/ai-evaluation-agent-harness/proposal.md

- Source: openspec/changes/ai-evaluation-agent-harness/proposal.md
- Lines: 1-30
- SHA256: 2b07fe59184643f073d4333a5ae80a84ca98022c368530231037b71db5a854c6

```md
## Why

当前 totalk.ai 只是静态评测内容发布与社区讨论站点，缺少真正可运行的 AI 评测 Agent，用户无法把自有火山引擎订阅或第三方大模型接入平台并实际执行评测。本次把网站升级为具备自建评测 harness 的 AI 评测 Agent 平台，让评测从「阅读资料」变成「配置模型 → 执行 → 评分 → 复盘」的闭环。

## What Changes

- 新增模型接入网关：支持火山引擎方舟（Volcengine Ark）预设与任意 OpenAI 兼容端点，API Key 服务端加密存储、仅返回掩码，提供连通性测试。
- 新增自建评测 harness：按用例逐条调用模型，支持关键词要点评分与 LLM 裁判评分，汇总通过率、平均分、逐条输出、耗时与 token 用量。
- 新增运行记录与 Agent 控制台 `/agent`：登录用户可管理自己的连接、编辑用例、运行评测并查看历史结果；管理员可创建平台共享连接。
- 全站增加 AI 元素：导航新增「AI 评测 Agent」入口，首页新增 Agent 能力带与入口 CTA，`/about` 增加模型接入与 harness 口径说明。
- 零新增运行时依赖，沿用 Tailwind `theme.extend` 视觉 token 与既有社区登录态。

## Capabilities

### New Capabilities

- `agent-model-gateway`: 模型连接（火山引擎与 OpenAI 兼容）的配置、加密存储、归属隔离与连通性测试。
- `agent-evaluation-harness`: 评测用例、模型调用、评分裁判、汇总统计与运行记录。
- `agent-console`: `/agent` Agent 控制台页面、历史回看与全站 AI 元素接入。

### Modified Capabilities

- `site-navigation`: 全局导航新增 `/agent` 入口，桌面端与移动端一致。

## Impact

- 新增 3 张 SQLite 表与 `0004` 增量迁移 + 启动幂等补表。
- 新增 `lib/agent/*`、`app/agent/*`、`components/agent/*` 与对应测试。
- 修改 `components/site-header.tsx`、`components/home/editorial-home.tsx`、`app/about/page.tsx`、`lib/db/schema.ts`、`instrumentation.ts`。
- 不修改 `package.json` 依赖、既有发布门禁 `publishedOnly()`、管理员会话或社区审核权限。
```

## openspec/changes/ai-evaluation-agent-harness/design.md

- Source: openspec/changes/ai-evaluation-agent-harness/design.md
- Lines: 1-63
- SHA256: 8ef35425705d3904e1830b2a60058b977accc9ad1b61857c09bcb6bd0da8c5a7

```md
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
```

## openspec/changes/ai-evaluation-agent-harness/tasks.md

- Source: openspec/changes/ai-evaluation-agent-harness/tasks.md
- Lines: 1-27
- SHA256: df1cb106e4f4f884ed4f6f88f109012824b846192761e0b31b196db74a5c14be

```md
## 1. 数据模型与迁移

- [ ] 1.1 新增 agent_model_connections、agent_eval_runs、agent_eval_run_items 三张表与类型定义
- [ ] 1.2 新增 0004_ai_eval_agent.sql、Drizzle snapshot 与 journal 条目
- [ ] 1.3 实现启动期幂等补表 ensureAgentHarnessTables 并接入 instrumentation.ts

## 2. 模型接入网关

- [ ] 2.1 实现火山引擎/自定义端点预设解析与 HTTPS 地址校验
- [ ] 2.2 实现基于 SESSION_SECRET 的 API Key AES-256-GCM 加密、解密与掩码
- [ ] 2.3 实现连接 CRUD、归属隔离查询与连通性测试纯函数（可注入 fetch）

## 3. Harness 内核

- [ ] 3.1 实现用例校验、chat completions 调用、关键词与 LLM 裁判评分及汇总
- [ ] 3.2 实现运行记录与逐条明细的持久化查询

## 4. Server Actions 与页面

- [ ] 4.1 实现连接管理、连通性测试与运行评测 Server Actions
- [ ] 4.2 实现 /agent Agent 控制台页面与交互组件
- [ ] 4.3 导航新增 /agent 入口，首页与 /about 增加 AI Agent 元素

## 5. 验证与交付

- [ ] 5.1 完成全量测试、类型检查、lint、构建与 OpenSpec 校验
- [ ] 5.2 分支推送、合并 main 并复核线上部署
```

## openspec/changes/ai-evaluation-agent-harness/specs/agent-console/spec.md

- Source: openspec/changes/ai-evaluation-agent-harness/specs/agent-console/spec.md
- Lines: 1-24
- SHA256: 887c63effa33fb2fb2ec48ee992237591391c78c71e2e865db027729b6b6da1b

```md
## ADDED Requirements

### Requirement: AI 评测 Agent 控制台

系统 SHALL 在 `/agent` 提供登录可见的 AI 评测 Agent 控制台，包含模型连接管理、评测执行台、评分方式选择、运行结果与历史回看；未登录访问 MUST 跳转 `/login`。

#### Scenario: 登录用户进入控制台

- **WHEN** 已登录社区用户访问 `/agent`
- **THEN** 页面展示连接列表、评测执行表单与运行历史，且只含本人及平台共享连接

#### Scenario: 未登录访问

- **WHEN** 匿名访客访问 `/agent`
- **THEN** 系统重定向至 `/login`，不渲染任何连接或运行数据

### Requirement: 全站 AI 元素表达

系统 SHALL 在首页展示 AI 评测 Agent 能力入口、`/about` 补充模型接入与 harness 口径，并在导航提供统一入口；新增视觉元素 MUST 使用现有 Tailwind `theme.extend` token，不引入新的运行时依赖。

#### Scenario: 首页导航与说明一致

- **WHEN** 访客浏览首页与 `/about`
- **THEN** 能看到 AI 评测 Agent 入口与模型接入、独立运行记录的说明，且响应式无横向溢出
```

## openspec/changes/ai-evaluation-agent-harness/specs/agent-evaluation-harness/spec.md

- Source: openspec/changes/ai-evaluation-agent-harness/specs/agent-evaluation-harness/spec.md
- Lines: 1-34
- SHA256: 6d4b1ac6bbe21be27c1fd100fbb341589a43aee44b3dbeeb1a7e05b0effbbbed

```md
## ADDED Requirements

### Requirement: 自建 Harness 执行与评分

系统 SHALL 提供可注入依赖的评测执行内核，按顺序对每条用例调用所选模型连接的 OpenAI 兼容 `/chat/completions`，支持关键词要点评分（`keyword`）与 LLM 裁判评分（`llm-judge`），并汇总通过率、平均分、完成数、失败数、总耗时与 token 用量。

#### Scenario: 关键词评分执行成功

- **WHEN** 用户选择关键词评分并运行包含 2 条用例的评测
- **THEN** 系统逐条调用模型并按预期关键词命中率给出 0-100 分数，汇总通过率与平均分

#### Scenario: LLM 裁判评分

- **WHEN** 用户选择 LLM 裁判评分且裁判返回合法 JSON `{score, reason}`
- **THEN** 系统记录解析出的分数与理由；解析失败时该条记为 `unscored` 并保留模型原始输出

#### Scenario: 单条调用失败不影响整体

- **WHEN** 某条用例请求超时或返回非 2xx
- **THEN** 系统记录该条错误并继续执行其余用例，运行整体标记为 `completed` 且汇总仅统计成功条目

### Requirement: 运行记录持久化与归属隔离

系统 SHALL 将每次运行与逐条明细持久化到 `agent_eval_runs` 与 `agent_eval_run_items`，记录按 `user_id` 归属；只有运行所有者可查看、删除自己的运行记录。

#### Scenario: 运行后回看历史

- **WHEN** 用户完成一次评测运行
- **THEN** `/agent` 历史列表展示该次运行的连接、评分方式、通过率、平均分与耗时，并可展开逐条输出

#### Scenario: 他人运行不可见

- **WHEN** 用户 A 请求用户 B 的运行详情或删除动作
- **THEN** 系统拒绝并返回未找到，不泄露明细
```

## openspec/changes/ai-evaluation-agent-harness/specs/agent-model-gateway/spec.md

- Source: openspec/changes/ai-evaluation-agent-harness/specs/agent-model-gateway/spec.md
- Lines: 1-48
- SHA256: fb4d03bc1596a6a626c81e4efffdf41aee7aa2989883b3a664351ecae23eb246

```md
## ADDED Requirements

### Requirement: 模型连接配置与火山引擎预设

系统 SHALL 允许登录用户创建个人模型连接，支持「火山引擎方舟」预设（默认 `https://ark.cn-beijing.volces.com/api/v3`）与「OpenAI 兼容」自定义端点（base URL、模型名、API Key）；管理员 SHALL 可创建对所有登录用户可见的平台共享连接。连接地址仅允许 https 或本机开发地址。

#### Scenario: 使用火山引擎订阅创建连接

- **WHEN** 登录用户选择火山引擎预设并填写 API Key 与模型名或 Endpoint ID
- **THEN** 系统创建归属该用户的连接，列表显示名称、提供方、模型与密钥掩码，不显示完整 API Key

#### Scenario: 自定义其他大模型端点

- **WHEN** 登录用户选择 OpenAI 兼容并填写自定义 HTTPS 地址、模型名与 API Key
- **THEN** 系统保存连接且仅在该用户或管理员会话中可用

#### Scenario: 拒绝不安全地址

- **WHEN** 用户提交明文外部 http 地址或非 http(s) 协议
- **THEN** 系统拒绝保存并返回可读校验错误

### Requirement: API Key 加密与归属隔离

系统 SHALL 使用基于 `SESSION_SECRET` 的 AES-256-GCM 加密存储 API Key，所有接口返回值与页面仅包含掩码；查询、修改与删除连接 MUST 限定为本人连接或平台共享连接（共享连接仅管理员可修改/删除）。

#### Scenario: 密文与掩码输出

- **WHEN** 任意连接管理接口或 `/agent` 页面返回连接数据
- **THEN** 响应中不包含完整 API Key 或密文，仅包含掩码

#### Scenario: 用户无法操作他人连接

- **WHEN** 用户 A 尝试测试、修改或删除用户 B 的私有连接
- **THEN** 系统拒绝操作且不泄露该连接是否存在

### Requirement: 连通性测试

系统 SHALL 提供连接测试动作，向配置的 chat completions 端点发送最小请求，记录 `last_checked_at` 与 `last_error`，返回成功延迟或可读错误信息。

#### Scenario: 测试通过

- **WHEN** 用户对有效连接执行连通性测试
- **THEN** 系统返回成功与耗时毫秒，并更新 `last_checked_at`

#### Scenario: 测试失败

- **WHEN** 端点不可达或鉴权失败
- **THEN** 系统返回可读错误并更新 `last_error`，不泄漏 API Key 原文
```

## openspec/changes/ai-evaluation-agent-harness/specs/site-navigation/spec.md

- Source: openspec/changes/ai-evaluation-agent-harness/specs/site-navigation/spec.md
- Lines: 1-15
- SHA256: cb8c4f80940f31cda0d202d4667a18e2bf9fbe1a6e5a5853b2b28e53525ffec7

```md
## MODIFIED Requirements

### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航中提供指向 `/agent`、`/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口，桌面端与移动端一致，替换原有禁用态「即将上线」。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「评测知识库」或「AI 评测 Agent」
- **THEN** 跳转到 `/wiki` 或 `/agent` 并返回 200（未登录访问 `/agent` 跳转 `/login`），不再显示禁用态

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击任一二级页面入口或「AI 评测 Agent」
- **THEN** 跳转到对应页面且菜单正确收起
```

