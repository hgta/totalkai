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
