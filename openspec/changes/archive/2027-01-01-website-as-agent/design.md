## Context

站点已完成四个内容/视觉/社区变更与 `ai-evaluation-agent-harness`（单模块评测 Agent）。现有架构：Next.js 15 App Router / React 19 / TypeScript strict / Drizzle + better-sqlite3 / Tailwind token，运行时依赖固定 6 项；已有 `agent_model_connections`（含平台共享连接与 AES-256-GCM 加密）、`agent_eval_runs`、`executeHarness`。

问题在于信息架构：网站仍是「静态目录 + 并列模块」，用户想要的是**网站即 Agent**——Agent 是主入口与编排者，内容/对比/社区/harness 是它的工具。

## Goals / Non-Goals

**Goals:**
- 首页与全局导航以 Agent 对话为主入口，用户用自然语言驱动站内所有能力。
- Agent 通过工具调用读取已发布内容、对比矩阵、方法论、社区话题与 harness，回答附带可点击证据卡，不编造评分。
- 站长一次配置火山引擎订阅（或自定义 OpenAI 兼容端点）即全站共享，无需访客各自填 Key。
- 零新增运行时依赖、零新增数据库表、不削弱现有安全与发布门禁。

**Non-Goals:**
- 不做多 Agent 自治 swarm、长期记忆或后台定时任务。
- 不把示例预览数据当成真实评测结论；不修改官方 `assistant_scores` 与榜单。
- 不让匿名访客执行写入型 harness 或管理模型连接。
- 不新增 POM/npm 依赖。

## Decisions

1. **Agent-First 信息架构（替代模块并列）**
   - 首页首屏即 `<SiteAgentWorkspace>`；数据概览带与评测洞察保留为 Agent 的证据与快捷任务入口。
   - 导航主入口「Agent」指向 `/`；原 `/agent` 变为管理员运行时底座 `/admin/agent`（`/agent` 兼容重定向到 `/` 或管理员设置）。
   - 任意内容页可通过全局抽屉唤起 Agent，自动附带当前页 `context`（slug / 类型 / 标题），回答后可一键返回。

2. **站点 Agent 运行时（纯内核 + 可注入依赖）**
   - `lib/site-agent/tools.ts`：工具注册表，每个工具有 `name`、`description`、`inputSchema`、`execute(ctx)`，返回 `AgentEvidence[]`（标题、摘要、Href、结构化指标/表格、来源类型）。工具覆盖：`search_knowledge`、`list_assistants`、`compare_assistants`、`show_scores`、`list_reviews`、`list_topics`、`explain_methodology`、`run_harness`。
   - `lib/site-agent/planner.ts`：若已配置共享模型，使用 OpenAI 兼容 tools/function-calling 进行 1–3 轮规划；否则按关键词/意图规则降级执行站内确定性工具。
   - `lib/site-agent/runtime.ts`：`runSiteAgent(input, deps)` 输出 `{ reply, steps, evidence, followUps, degraded, modelConfigured }`；`deps` 可注入 `chatImpl`、`tools`、`now`，无网络 TDD。
   - `lib/site-agent/prompts.ts`：系统提示词定义「前沿数据编辑部」评测顾问人格，强制引用证据、区分示例预览与真实评分、拒绝臆造结论。

3. **站长一次配置，全站共享**
   - 复用 `agent_model_connections` 中 `owner_user_id IS NULL` 的平台共享连接；管理员在 `/admin/agent` 配置火山引擎预设或自定义 OpenAI 兼容端点，沿用 AES-256-GCM 加密与掩码输出。
   - 服务端运行 Agent 时读取共享连接并解密密钥；前端与 API 响应仅返回 `modelConfigured` 布尔与掩码，绝不输出密钥。
   - 匿名访客可调用 Agent 对话端点，按 `x-real-ip` / XFF 末段做进程内固定窗口限流（10 次/60 秒，键上限 5000）；`run_harness` 工具与写入操作要求登录会话。

4. **证据优先与降级**
   - 每个工具结果均来自 `lib/queries.ts` 的 `publishedOnly()` 或社区已发布查询；Agent 回答附带可点击证据卡，前端展示「来源：已发布评测知识库 / 官方评分 / 示例预览 / 社区话题」。
   - 外部模型调用超时、鉴权失败或未配置时，自动降级为本地规则规划并在回答中标注「当前以站内确定性模式运行」，不阻断用户获取站内信息。

## Risks / Trade-offs

- [风险] 开放式自然语言可能诱导编造评分 → 缓解：系统提示词 + 证据卡强绑定 + 工具只允许读取已发布数据，无证据时不给数值结论。
- [风险] 匿名调用消耗站长模型额度 → 缓解：IP 固定窗口限流、单次工具调用上限 3 个、单次回答上下文裁剪，管理员可在设置中关闭共享模型降级为确定性模式。
- [风险] 首页从内容展示改为 Agent 工作台可能降低首屏信息密度 → 缓解：保留数据概览带与评测洞察，并提供快捷任务 chips。
- [风险] 全局抽屉与现有页面状态冲突 → 缓解：抽屉独立上下文，不改写页面原有表单与视图状态。

## Migration Plan

无新增表与迁移；复用 `0004` 三表与启动期补表守护。部署时只需发布新代码；管理员在 `/admin/agent` 填入火山引擎 API Key 即启用全站模型能力，未配置时 Agent 以确定性模式工作。回滚软链接到上一版本即可。

## Open Questions

- 火山引擎 API Key 与模型/Endpoint ID 由站长在 `/admin/agent` 填入，仓库与环境变量不保存真实凭据。
