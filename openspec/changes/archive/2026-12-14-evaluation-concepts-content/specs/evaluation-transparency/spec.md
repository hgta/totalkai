## MODIFIED Requirements

### Requirement: 评测方法总纲页

系统 SHALL 提供 `/methodology` 页面，逐一解释九维度的评分口径与证据要求，口径内容 MUST 来自共享九维度常量，与首页罗盘、评分卡保持一致。页面 SHALL 在九维度列表之后展示「核心概念」区块，概念内容 MUST 来自共享评测概念常量，与首页罗盘保持一致。

#### Scenario: 访问方法总纲

- **WHEN** 访客访问 `/methodology`
- **THEN** 系统返回 200 并展示九个维度（每个含名称、评分口径与证据要求）以及核心概念区块

#### Scenario: 口径与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的维度名称
- **THEN** 两者名称与顺序完全一致（同源常量）

#### Scenario: 核心概念与首页一致

- **WHEN** 对比 `/methodology` 与首页罗盘的核心概念区块
- **THEN** 两者概念名称、分类与顺序完全一致（同源概念常量）
