# Comet Design Handoff

- Change: website-as-agent
- Phase: design
- Mode: compact
- Context hash: eb048429f9bdcb7b04a8b397404aac6c631b4f2fe9074e8ea7d9bf36dad1fa75

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/website-as-agent/proposal.md

- Source: openspec/changes/website-as-agent/proposal.md
- Lines: 1-30
- SHA256: 030dcfa7166fd8bb89be1e92c94d66690eabe66606c1dd6c0a02bd3316868aac

```md
## Why

上一变更把网站做成了「静态内容站 + 一个 AI 评测 Agent 模块」，与用户真实目标不符。用户要的是**整个网站本身就是一个评测 Agent**：访客进入站点即与 Agent 协作完成评测信息获取、对比、众测与执行，站内内容、对比矩阵、社区与 harness 都是这个 Agent 的工具与证据来源，而不是并列的静态栏目。模型由站长用火山引擎订阅一次配置、全站共享。

## What Changes

- 首页重构为全站 Agent 工作台：自然语言任务输入、能力建议、分步执行过程、图文证据卡与后续追问；保留「前沿数据编辑部」视觉语言与数据概览带。
- 新增全站 Agent 运行时：意图识别 → 多步工具规划 → 调用站内检索/对比/方法论/社区/harness 工具 → 结构化回答与证据引用；模型不可用时以确定性规则引擎降级回答站内检索。
- 新增全局 Agent 抽屉：任意页面可唤起并自动带入当前页面上下文，任务结束后可回到原页面。
- 模型接入收敛为管理员一次配置：沿用加密存储，支持火山引擎方舟预设与自定义 OpenAI 兼容端点，平台共享连接对全站 Agent 生效，密钥绝不下发前端；匿名访客可使用 Agent 对话（限流），写入类操作仍需登录/管理员。
- `/agent` 从独立产品模块收敛为 Agent 运行时底座（管理员设置与 harness 执行历史），导航与首页以 Agent 对话为主入口。

## Capabilities

### New Capabilities

- `site-agent-runtime`: 全站 Agent 的意图规划、站内工具调用、证据卡响应、模型降级与限流。
- `site-agent-workspace`: 首页 Agent 工作台、全局抽屉、页面上下文注入与内容页「交给 Agent」入口。
- `site-agent-model-admin`: 管理员一次配置全站共享模型（火山引擎 / OpenAI 兼容），服务端加密与隔离。

### Modified Capabilities

- `site-navigation`: 主导航以「Agent」为主入口，收敛原 `/agent` 独立模块定位，桌面端与移动端一致。

## Impact

- 新增 `lib/site-agent/*`、`components/site-agent/*`、`app/api/site-agent/route.ts`（或 Server Action）、`/admin/agent` 管理页。
- 重构 `app/page.tsx`、`components/home/editorial-home.tsx`、`components/site-header.tsx` 及各内容页的 Agent 入口。
- 复用 `agent_model_connections`、`agent_eval_runs` 与 `lib/agent/harness.ts`，无新增数据库表与运行时依赖。
- 不修改 `publishedOnly()`、`lib/admin-session.ts`、官方评分/榜单、社区审核与权限体系。
```

## openspec/changes/website-as-agent/design.md

- Source: openspec/changes/website-as-agent/design.md
- Lines: 1-56
- SHA256: 1c2258e6e0c3a830977fec09911d7db633d0db9bd7d5e317fb464da8378c3cd0

```md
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
```

## openspec/changes/website-as-agent/tasks.md

- Source: openspec/changes/website-as-agent/tasks.md
- Lines: 1-22
- SHA256: c38a73c13c56f3a6be1b71c8a34de9f4998c129fc47745559e83981be4de6047

```md
## 1. 全站 Agent 运行时

- [ ] 1.1 实现站内工具注册表与证据卡模型（知识库/助手/对比/评分/文章/话题/方法论/harness）
- [ ] 1.2 实现确定性意图规划与模型增强规划、系统提示词、运行时主入口与限流
- [ ] 1.3 新增 `tests/lib/site-agent/` 覆盖工具调用、降级、证据口径与限流

## 2. 站点 Agent 接口与管理配置

- [ ] 2.1 实现 `/api/site-agent` 对话接口与 `askSiteAgentAction`，匿名可用且写入需登录
- [ ] 2.2 实现 `/admin/agent` 管理员共享模型配置页（火山引擎预设 / 自定义端点 / 测试 / 掩码）
- [ ] 2.3 `/agent` 收敛重定向，保持既有连接与运行历史不丢失

## 3. 全站 Agent 化页面与交互

- [ ] 3.1 首页重构为 Agent 工作台（输入、快捷任务、步骤、证据卡、追问）
- [ ] 3.2 全局 Agent 抽屉与内容页上下文注入、导航主入口调整
- [ ] 3.3 更新首页/导航/关于页说明与对应测试

## 4. 验证与交付

- [ ] 4.1 全量 lint / typecheck / test / build / OpenSpec 校验与审查
- [ ] 4.2 分支推送、合并 main、部署与线上复核
```

## openspec/changes/website-as-agent/specs/site-agent-model-admin/spec.md

- Source: openspec/changes/website-as-agent/specs/site-agent-model-admin/spec.md
- Lines: 1-20
- SHA256: f03d1150ac04872aca449f9f15275f50c5d3085257dfb3cdbd9baf5cd95899d9

```md
## ADDED Requirements

### Requirement: 站长一次配置全站共享模型

系统 SHALL 允许管理员在 `/admin/agent` 配置一条全站共享模型连接（火山引擎方舟预设或自定义 OpenAI 兼容端点），服务端加密保存 API Key，配置生效后所有访客使用的站点 Agent 均可通过该连接调用模型；非管理员不得创建、修改或删除共享连接。

#### Scenario: 管理员绑定火山引擎订阅

- **WHEN** 管理员填入火山引擎 API Key 与模型名或 Endpoint ID
- **THEN** 系统保存平台共享连接并显示掩码，首页 Agent 进入模型增强模式

#### Scenario: 密钥不下发前端

- **WHEN** 任意页面、API 或 Server Action 返回模型配置信息
- **THEN** 响应仅包含是否配置与密钥掩码，不包含完整密钥或密文

#### Scenario: 非管理员无权配置

- **WHEN** 普通登录用户或匿名访客尝试创建共享连接
- **THEN** 系统拒绝操作，不影响其使用确定性模式的站点 Agent
```

## openspec/changes/website-as-agent/specs/site-agent-runtime/spec.md

- Source: openspec/changes/website-as-agent/specs/site-agent-runtime/spec.md
- Lines: 1-38
- SHA256: 91f89bd30df0a64693750eed576a932d1b0b242764efffb48d516270a7f9e600

```md
## ADDED Requirements

### Requirement: 全站 Agent 意图规划与工具调用

系统 SHALL 提供全站 Agent 运行时，接收自然语言任务，规划并执行站内工具（评测知识库检索、助手档案、横向对比、官方评分、评测文章、社区话题、方法论、harness 执行），返回文字回答、执行步骤与可点击证据卡；所有检索工具 MUST 只读取已发布内容，示例预览 MUST 显式标注。

#### Scenario: 自然语言检索与证据引用

- **WHEN** 访客输入「有哪些关于基准污染的知识条目」
- **THEN** Agent 调用知识库检索工具并返回已发布条目卡片与链接，回答标注来源

#### Scenario: 模型不可用时确定性降级

- **WHEN** 站长尚未配置共享模型或模型调用失败
- **THEN** Agent 以站内确定性规则执行可回答的工具，返回证据卡并标注「站内确定性模式」，不报错阻断

### Requirement: 匿名访问限流与写入门禁

系统 SHALL 允许匿名访客使用 Agent 对话并按客户端 IP 限流（10 次/60 秒，键数量有上限）；`run_harness` 工具与任何写入操作 MUST 要求社区登录会话，未登录时只返回登录引导与可读回答。

#### Scenario: 匿名高频请求被限流

- **WHEN** 同一匿名客户端 60 秒内第 11 次请求 Agent
- **THEN** 系统返回限流提示，不调用外部模型

#### Scenario: 匿名请求执行评测

- **WHEN** 未登录访客要求 Agent 运行 harness
- **THEN** Agent 不执行写入，返回登录引导与可执行的只读替代建议

### Requirement: 证据口径与透明说明

Agent 回答 SHALL 绑定证据卡，禁止编造数值评分；官方评分、示例预览与社区众测 MUST 在证据来源上明确区分，且不得将示例数据表述为真实评测结论。

#### Scenario: 无证据时不臆造评分

- **WHEN** 用户询问尚无已发布评分的助手具体得分
- **THEN** Agent 说明当前无已发布评分并给出可比对的已发布内容或示例预览标注，不编造分数
```

## openspec/changes/website-as-agent/specs/site-agent-workspace/spec.md

- Source: openspec/changes/website-as-agent/specs/site-agent-workspace/spec.md
- Lines: 1-29
- SHA256: fcdb8d2e76c9df7d6e5f981ad76c8678f54022efdd9b55253e67a2f66f6dee5d

```md
## ADDED Requirements

### Requirement: 首页即 Agent 工作台

系统 SHALL 将首页首屏呈现为全站 Agent 工作台，提供自然语言输入、快捷任务建议、分步执行过程、证据卡与追问建议，并保留数据概览带与评测洞察作为 Agent 的证据入口。

#### Scenario: 访客进入站点开始任务

- **WHEN** 访客打开首页
- **THEN** 首屏直接可见 Agent 对话工作台与快捷任务，无需先进入独立模块

#### Scenario: 快捷任务与对话一致

- **WHEN** 访客点击快捷任务芯片
- **THEN** 系统以该任务发起 Agent 对话并展示执行步骤与证据卡

### Requirement: 全局 Agent 抽屉与页面上下文

系统 SHALL 在全局导航提供可随时唤起的 Agent 抽屉，自动携带当前页面上下文（类型、slug、标题），并支持从任意内容页发起「让 Agent 解读本页」；抽屉不得改写原页面表单或视图状态。

#### Scenario: 在知识库详情页唤起 Agent

- **WHEN** 访客在 `/wiki/[slug]` 打开 Agent 抽屉并提问
- **THEN** Agent 收到当前词条上下文并返回基于该词条与已发布内容的回答，抽屉关闭后原页面状态不变

#### Scenario: 桌面与移动端一致

- **WHEN** 桌面或移动访客点击导航中的 Agent 入口
- **THEN** 均可唤起工作台或抽屉，交互可用且无横向溢出
```

## openspec/changes/website-as-agent/specs/site-navigation/spec.md

- Source: openspec/changes/website-as-agent/specs/site-navigation/spec.md
- Lines: 1-15
- SHA256: bea12a317f39b04b6d061be3c0b1f318370d7975a77afa96ab83a03597649234

```md
## MODIFIED Requirements

### Requirement: 二级页面导航入口可用

系统 SHALL 在全局导航以「Agent」作为主入口（指向 `/` 的首页 Agent 工作台并提供全局抽屉），并保留指向 `/wiki`、`/assistants`、`/reviews`、`/compare`、`/methodology`、`/about` 的可点击入口；桌面端与移动端一致。原 `/agent` 独立模块收敛为管理员运行时底座入口，不再作为普通访客的主要导航项。

#### Scenario: 桌面端导航点击

- **WHEN** 桌面访客点击导航中的「Agent」或任一二级页面入口
- **THEN** 分别进入首页 Agent 工作台或对应二级页面并返回 200，不再以独立 `/agent` 模块作为主入口

#### Scenario: 移动端导航一致

- **WHEN** 移动访客展开菜单并点击「Agent」或任一二级页面入口
- **THEN** 跳转到对应页面且菜单正确收起，Agent 抽屉可正常唤起
```

