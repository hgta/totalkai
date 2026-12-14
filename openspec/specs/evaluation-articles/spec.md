# evaluation-articles Specification

## Purpose
TBD - created by archiving change site-secondary-pages. Update Purpose after archive.
## Requirements
### Requirement: 评测文章列表与详情

系统 SHALL 提供 `/reviews` 列表页与 `/reviews/[slug]` 详情页，列表展示已发布评测文章（标题、摘要、发布日期），详情展示正文、关联助手与关联维度。

#### Scenario: 访问评测文章列表

- **WHEN** 访客访问 `/reviews`
- **THEN** 系统返回 200 并列出所有已发布评测文章，按发布日期倒序

#### Scenario: 访问评测文章详情

- **WHEN** 访客访问一个已发布文章的 `/reviews/[slug]`
- **THEN** 系统返回 200 并展示正文与关联的助手链接、维度标签

#### Scenario: 访问未发布文章

- **WHEN** 访客访问草稿状态文章的 `/reviews/[slug]`
- **THEN** 系统返回 404

### Requirement: 文章与助手/维度互链

系统 SHALL 允许评测文章关联一个或多个助手 slug 与九维度中的若干维度，并在详情页以可点击形式呈现，指向对应助手档案与 wiki 维度词条。

#### Scenario: 点击文章中的关联助手

- **WHEN** 访客点击评测文章详情中的关联助手标签
- **THEN** 跳转到该助手的 `/assistants/[slug]` 页面

#### Scenario: 点击文章中的关联维度

- **WHEN** 访客点击评测文章详情中的关联维度标签
- **THEN** 跳转到对应的 wiki 维度筛选或词条页

