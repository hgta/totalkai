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
