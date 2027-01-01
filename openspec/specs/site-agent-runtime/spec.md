# site-agent-runtime Specification

## Purpose
TBD - created by archiving change website-as-agent. Update Purpose after archive.
## Requirements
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

