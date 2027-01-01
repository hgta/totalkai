---
comet_change: website-as-agent
role: technical-design
canonical_spec: openspec
status: final
archived-with: 2027-01-01-website-as-agent
status: final
---

# 整个网站即评测 Agent · 技术设计

## 1. 目标与边界

上一变更 `ai-evaluation-agent-harness` 将网站做成了「静态内容站 + 独立 Agent 模块」，与用户意图不符。本变更把**整个网站重构为评测 Agent**：首页即 Agent 工作台，全站导航与任意页面都可唤起 Agent，站内内容、对比矩阵、社区与 harness 作为 Agent 的工具与证据来源；模型由站长用火山引擎订阅一次配置、全站共享。

硬边界：零新增运行时依赖、零新增数据库表；不修改 `publishedOnly()`、管理员会话、社区审核与官方 `assistant_scores` / 榜单；API Key 仅服务端加密使用，绝不下发前端与公开 RSC。

## 2. 架构与数据流

```
访客（首页工作台 / 全局抽屉 / 内容页上下文）
  └─ POST /api/site-agent (或 askSiteAgentAction)
       ├─ 匿名 IP 固定窗口限流（10/60s，key 上限 5000）
       ├─ lib/site-agent/runtime.ts: runSiteAgent(input, deps)
       │    ├─ 规划器：共享模型 tools function-calling ⇄ 确定性意图规则降级
       │    ├─ 工具注册表 lib/site-agent/tools.ts（只读已发布内容）
       │    │    search_knowledge / list_assistants / compare_assistants /
       │    │    show_scores / list_reviews / list_topics /
       │    │    explain_methodology / run_harness(需登录)
       │    └─ 证据卡 AgentEvidence[]（标题/摘要/Href/来源类型/指标）
       └─ 返回 { reply, steps, evidence, followUps, degraded, modelConfigured }
```

管理员在 `/admin/agent` 配置平台共享模型连接（复用 `agent_model_connections` 中 `owner_user_id IS NULL`），服务端解密后供全站 Agent 调用；火山引擎方舟预设 `https://ark.cn-beijing.volces.com/api/v3` 与自定义 OpenAI 兼容端点共用 `lib/agent/client.ts`。

## 3. 模块设计

- `lib/site-agent/types.ts`：`AgentEvidence`、`AgentStep`、`SiteAgentRequest`、`SiteAgentResponse`，证据来源枚举 `published-content | official-score | sample-preview | community | harness`。
- `lib/site-agent/tools.ts`：`SITE_AGENT_TOOLS` 与 `executeTool(toolName, args, ctx)`；仅通过 `lib/queries.ts` 的 `publishedOnly()` 与 `lib/community-queries.ts` 的已发布查询读取；`run_harness` 复用 `executeHarness`，要求 `ctx.user` 非空。
- `lib/site-agent/planner.ts`：`planDeterministic(message)` 规则意图映射；`planWithModel(...)` 使用 OpenAI 兼容 tools 调用并解析 tool_calls；失败自动降级。
- `lib/site-agent/prompts.ts`：系统提示词，定义「前沿数据编辑部」评测顾问人格，强制证据引用、区分示例预览与真实评分、禁止臆造数值。
- `lib/site-agent/runtime.ts`：`runSiteAgent(input, deps)`，`deps` 含 `chatImpl`、`tools`、`now`；限制最多 3 轮规划与 3 个工具调用，裁剪模型上下文；无证据时不输出数值结论。
- `lib/site-agent/rate-limit.ts`：匿名 IP 固定窗口 Map（上限 5000 键、惰性清理），优先 `x-real-ip`、其次 XFF 末段。
- `app/api/site-agent/route.ts`：POST JSON 对话接口；`/admin/agent` 管理员配置页；`/agent` 重定向到 `/`（管理员可直接访问 `/admin/agent`）。
- `components/site-agent/*`：首页工作台、消息与证据卡、快捷任务 chips、全局抽屉与上下文注入。
- `app/page.tsx` / `components/home/editorial-home.tsx`：首屏 Agent 工作台 + 数据概览带与评测洞察；`components/site-header.tsx`：导航主入口「Agent」与抽屉触发。

## 4. 安全与测试策略

- 匿名仅能调用只读 Agent 工具；`run_harness` 与连接配置需登录/管理员。
- 共享 API Key 仅管理员可写，所有响应仅含 `modelConfigured` 与掩码；测试断言端点与页面不含密钥或密文。
- 公开查询经 `publishedOnly()`；示例预览证据卡带明确标注。
- TDD 覆盖：`tests/lib/site-agent/{tools,planner,runtime,rate-limit}.test.ts`、`tests/app/site-agent-api.test.ts`、`tests/app/admin-agent-page.test.tsx`、`tests/components/site-agent-workspace.test.tsx`；全部注入依赖，无真实外网调用。

## 5. 风险与缓解

- 模型额度消耗 → IP 限流、工具上限、上下文裁剪、管理员可关闭共享模型。
- 编造评分 → 系统提示词 + 证据强绑定 + 只读工具，无证据不给数值。
- 首屏信息密度下降 → 保留数据概览带、评测洞察与快捷任务 chips。
