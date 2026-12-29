# content-repository Specification

## Purpose
TBD - created by archiving change platform-foundation. Update Purpose after archive.
## Requirements
### Requirement: 内容公共基表结构与唯一 slug

系统 SHALL 提供 `content_items` 公共基表，包含 `id`、`type`、`slug`、`title`、`status`、`created_at`、`updated_at`、`published_at` 字段，并对 `slug` 施加唯一约束。系统 SHALL 额外提供可空的结构化元数据字段（`summary`、`tags`、`source`、`dataDate`、`aiGenerated`、`demo`），供各内容类型扩展表关联与前台筛选/溯源展示使用。`demo=true` 标记演示数据，前台评分卡/对比表 MUST 对其显式标注。

#### Scenario: 插入重复 slug

- **WHEN** 写入一条 slug 与既有记录相同的 `content_items` 记录
- **THEN** 写入失败并返回唯一约束冲突错误

#### Scenario: 按类型与状态查询

- **WHEN** 按 `type` 与 `status` 组合查询内容
- **THEN** 查询命中 `(type, status)` 复合索引并返回匹配记录

#### Scenario: 结构化元数据可空

- **WHEN** 写入一条未提供 `source`、`dataDate`、`aiGenerated`、`demo` 的内容记录
- **THEN** 记录写入成功，上述字段为 null，不影响既有查询

#### Scenario: 演示数据显式标注

- **WHEN** 前台渲染一条 `demo=true` 的已发布内容
- **THEN** 评分卡或对比表上显示「演示数据」标识，避免被误认为真实评测结论

### Requirement: 发布状态机与合法流转

系统 SHALL 维护 `draft`、`in-review`、`published` 三态，仅允许 `draft→in-review`、`in-review→published`、`in-review→draft`、`published→draft` 四种流转。

#### Scenario: 执行合法流转

- **WHEN** 将一条 `draft` 记录提交为 `in-review`
- **THEN** 状态变更为 `in-review` 且 `updated_at` 被更新

#### Scenario: 执行非法流转

- **WHEN** 尝试将一条 `draft` 记录直接变更为 `published`
- **THEN** 系统抛出错误且记录状态保持不变

### Requirement: 前台查询仅返回已发布内容

系统 SHALL 保证所有前台数据访问仅返回 `status` 为 `published` 的记录。

#### Scenario: 前台查询时存在草稿

- **WHEN** 数据库中同时存在 `draft` 与 `published` 记录且执行前台列表查询
- **THEN** 查询结果仅包含 `published` 记录

#### Scenario: 直接访问未发布内容的 URL

- **WHEN** 访客直接访问一条 `draft` 记录对应的详情 URL
- **THEN** 系统返回 404，不展示该内容

### Requirement: 数据库迁移可重复执行

系统 SHALL 提供可重复执行的迁移命令，已应用过的迁移不得重复执行。

#### Scenario: 连续两次执行迁移

- **WHEN** 在同一数据库上连续执行两次迁移命令
- **THEN** 第二次执行不产生结构变更且不报错

### Requirement: 环境变量缺失时启动失败

系统 SHALL 在启动时校验必需环境变量，缺失时立即失败并输出指明缺失变量的错误。

#### Scenario: 缺少 DATABASE_PATH 时启动应用

- **WHEN** 在未设置 `DATABASE_PATH` 的情况下启动应用
- **THEN** 应用启动失败并输出指明该变量缺失的错误信息

### Requirement: 按类型查询扩展内容

系统 SHALL 提供按 `type` 关联查询扩展表（wiki_entries / assistant_profiles / review_articles）的能力，且查询入口统一封装于 `lib/queries.ts`，继续保证只返回 `published` 记录。

#### Scenario: 查询 wiki 类型内容含扩展字段

- **WHEN** 通过统一查询入口按 `type='wiki'` 查询
- **THEN** 返回记录包含基表字段与 wiki_entries 扩展字段，且仅含已发布记录

#### Scenario: 草稿扩展内容不返回

- **WHEN** 一条 wiki 扩展内容处于 draft 状态
- **THEN** 统一查询入口不返回该记录

### Requirement: 社区互动目标必须引用已发布内容

系统 SHALL 在写入评论、回复、反应、收藏、关注、投票、话题关联与众测投票前校验目标 `content_items.status = 'published'`，且所有社区互动查询 SHALL 过滤 `status` 非公开的互动记录，不得绕过既有前台 `publishedOnly()` 门禁。

#### Scenario: 草稿内容上的互动写入被拒绝

- **WHEN** 通过任何 Server Action 对 draft 内容提交互动
- **THEN** 写入被拒绝且返回通用错误，前台不暴露该草稿

#### Scenario: 已隐藏评论不出现在公开列表

- **WHEN** 一条评论被管理员隐藏
- **THEN** 公开评论列表与计数均不包含该评论

#### Scenario: 话题关联草稿内容被拒绝

- **WHEN** 已登录用户创建话题时关联一条未发布内容
- **THEN** 系统拒绝写入并返回通用错误

#### Scenario: 已下架内容从收藏与关注列表消失

- **WHEN** 用户收藏的内容或关注的话题之后被隐藏、删除或不再是已发布状态
- **THEN** 该记录不出现在个人主页的收藏或关注列表中，公开查询同样不返回

