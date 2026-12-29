# community-topics Specification

## Purpose
TBD - created by archiving change community-interactions-and-publishing. Update Purpose after archive.
## Requirements
### Requirement: 社区话题与提问

系统 SHALL 提供 `/community` 社区列表、话题详情页与发帖入口，允许已登录用户发起话题/提问帖（可关联已发布内容或评测维度），帖子默认进入审核队列，审核通过后公开展示并可按维度或类型筛选。

#### Scenario: 发起并审核话题

- **WHEN** 已登录用户提交合规话题
- **THEN** 话题以 `in-review` 状态进入管理审核队列；管理员通过后出现在社区列表

#### Scenario: 未登录访问社区

- **WHEN** 未登录访客访问 `/community`
- **THEN** 可只读浏览已审核话题，发帖按钮引导登录

#### Scenario: 按维度与类型筛选列表

- **WHEN** 访客在 `/community` 选择某个评测维度或「提问」类型
- **THEN** 列表只展示已发布且匹配该维度或类型的话题

#### Scenario: 本人查看待审话题详情

- **WHEN** 作者访问自己处于 `in-review` 的话题详情
- **THEN** 页面展示话题内容与待审提示；其他用户（包括未登录访客）访问同一地址返回 404

#### Scenario: 隐藏或删除的话题不可见

- **WHEN** 话题被管理员 `hidden` 或作者删除为 `deleted`
- **THEN** 任何访客访问其详情页均返回 404

### Requirement: 首页社区动态流与后台审核扩展

系统 SHALL 在首页展示社区最新热议/讨论模块（仅已审核通过内容，取最新已发布话题），并在 `/admin` 同页分区提供评论与话题的通过、隐藏与恢复操作；隐藏后前台不可见。

#### Scenario: 首页社区动态只含审核通过内容

- **WHEN** 社区中存在待审与被隐藏的帖子
- **THEN** 首页社区动态流不展示这两类内容

#### Scenario: 管理员隐藏已公开话题

- **WHEN** 管理员在后台隐藏一条已公开话题
- **THEN** 该话题从社区列表与首页动态流消失，后台可恢复

#### Scenario: 管理员审核操作留痕

- **WHEN** 管理员对评论或话题执行通过、隐藏或恢复
- **THEN** 状态按合法流转更新并输出包含操作者、动作、对象与时间的 `[community-audit]` 结构化日志

#### Scenario: 导航提供社区入口

- **WHEN** 用户查看站点导航（桌面端与移动端）
- **THEN** 导航包含指向 `/community` 的「社区」入口并正确显示当前激活态

