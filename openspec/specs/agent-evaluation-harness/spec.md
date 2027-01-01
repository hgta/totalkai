# agent-evaluation-harness Specification

## Purpose
TBD - created by archiving change ai-evaluation-agent-harness. Update Purpose after archive.
## Requirements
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

