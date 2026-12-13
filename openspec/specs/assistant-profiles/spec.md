# assistant-profiles Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 助手档案列表与详情

系统 SHALL 提供 `/assistants` 列表页与 `/assistants/[slug]` 详情页，列表展示已发布的助手档案卡片（名称、厂商、定位、综合分），详情展示厂商、入口、能力范围与九维度评分卡。

#### Scenario: 访问助手档案列表

- **WHEN** 访客访问 `/assistants`
- **THEN** 系统返回 200 并列出所有已发布助手档案，不展示草稿

#### Scenario: 访问助手档案详情

- **WHEN** 访客访问一个已发布助手的 `/assistants/[slug]`
- **THEN** 系统返回 200 并展示该助手的厂商、入口、能力范围与九维度评分卡

#### Scenario: 访问未发布助手详情

- **WHEN** 访客访问一个草稿状态助手的 `/assistants/[slug]`
- **THEN** 系统返回 404

### Requirement: 九维度评分卡

系统 SHALL 以共享九维度常量渲染助手评分卡，每个维度显示分数（0–100）、评分口径摘要与证据来源；演示数据须显式标注「演示数据」。

#### Scenario: 评分卡使用共享维度

- **WHEN** 渲染任一助手的评分卡
- **THEN** 九个维度名称与顺序来自 `lib/evaluation-dimensions.ts`，与首页罗盘一致

#### Scenario: 演示数据标注

- **WHEN** 展示一条标记为演示的评分
- **THEN** 评分卡上显示「演示数据」标识，避免被误认为真实评测结论

#### Scenario: 无已发布评分时展示空态

- **WHEN** 一个已发布助手档案没有任何 `published` 且 `demo=false` 的评分记录
- **THEN** 评分卡位置显示「待真实评测」空态，不展示任何演示分数

