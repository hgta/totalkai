# site-agent-workspace Specification

## Purpose
TBD - created by archiving change website-as-agent. Update Purpose after archive.
## Requirements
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

