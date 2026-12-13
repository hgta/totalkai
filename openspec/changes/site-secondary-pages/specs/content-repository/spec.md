## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: 按类型查询扩展内容

系统 SHALL 提供按 `type` 关联查询扩展表（wiki_entries / assistant_profiles / review_articles）的能力，且查询入口统一封装于 `lib/queries.ts`，继续保证只返回 `published` 记录。

#### Scenario: 查询 wiki 类型内容含扩展字段

- **WHEN** 通过统一查询入口按 `type='wiki'` 查询
- **THEN** 返回记录包含基表字段与 wiki_entries 扩展字段，且仅含已发布记录

#### Scenario: 草稿扩展内容不返回

- **WHEN** 一条 wiki 扩展内容处于 draft 状态
- **THEN** 统一查询入口不返回该记录
