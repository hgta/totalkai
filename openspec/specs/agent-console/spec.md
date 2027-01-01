# agent-console Specification

## Purpose
TBD - created by archiving change ai-evaluation-agent-harness. Update Purpose after archive.
## Requirements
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

