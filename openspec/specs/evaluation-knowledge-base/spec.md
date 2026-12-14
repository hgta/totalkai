# evaluation-knowledge-base Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 词条列表与多维标签分类

系统 SHALL 提供 `/wiki` 词条列表页，按四维标签（评测维度、评测方法、应用场景、指标术语）组织词条，并支持按应用场景 tab 与评测维度筛选。场景 tab SHALL 包含「全部」选项且作为默认项，使无场景标签的词条（如概念类词条）在默认视图可见；「全部」之外仍提供电商导购、购物决策、售后客服场景筛选。

#### Scenario: 访问知识库列表

- **WHEN** 访客访问 `/wiki`
- **THEN** 系统返回 200 并展示全部已发布词条（默认「全部」场景，不按单一场景过滤），概念类词条在默认视图可见

#### Scenario: 按场景筛选

- **WHEN** 访客选择场景 tab「售后客服」
- **THEN** 列表仅展示 `scenario` 标签含「售后客服」的已发布词条

#### Scenario: 按维度筛选

- **WHEN** 访客在维度下拉选择「幻觉控制」
- **THEN** 列表仅展示 `dimension` 标签含「幻觉控制」的已发布词条

### Requirement: 词条详情与互链

系统 SHALL 提供 `/wiki/[slug]` 详情页，展示词条定义、评量口径、证据与来源数据日期，并展示相关词条链接。未发布词条 MUST 返回 404。

#### Scenario: 访问已发布词条

- **WHEN** 访客访问一个 `status=published` 的词条 slug
- **THEN** 页面展示定义、口径、证据卡与来源数据日期，并列出相关词条链接

#### Scenario: 访问草稿词条

- **WHEN** 访客直接访问一个 `status=draft` 的词条 slug
- **THEN** 系统返回 404，不展示任何内容

### Requirement: 词条结构化元数据

系统 SHALL 为每条 wiki 词条存储 `dimension`、`method`、`scenario`、`term` 四类标签、来源与数据日期，且这些元数据 SHALL 随内容一同发布与审核。

#### Scenario: 发布带标签的词条

- **WHEN** admin 审核发布一条带 `scenario=购物决策`、`dimension=决策质量` 的词条
- **THEN** 前台列表可按这两个标签检索到该词条

### Requirement: 种子内容的发布边界

系统 SHALL 允许 AI 生成的专业 wiki 词条（方法论/术语/场景指南）经审核发布，但 MUST NOT 将 `demo=true` 的演示评分或演示横评文章作为已发布内容对前台可见。

#### Scenario: 专业 wiki 词条可发布

- **WHEN** admin 审核一条 `aiGenerated=true, demo=false` 的专业 wiki 词条
- **THEN** 该词条可发布为 published 并在前台可见

#### Scenario: 演示内容默认留草稿

- **WHEN** seed 脚本生成 `demo=true` 的助手评分或横评文章
- **THEN** 该内容保持 draft 状态，前台不可见，直至人工替换为真实数据后发布

