# community-interactions Specification

## Purpose
TBD - created by archiving change community-interactions-and-publishing. Update Purpose after archive.
## Requirements
### Requirement: 评论与楼中回复

系统 SHALL 允许已登录用户对 `status=published` 的内容发表评论与对评论回复，支持本人编辑/删除，记录长度上限与频率限制；未登录用户只读并见登录引导。

#### Scenario: 登录用户发表评论

- **WHEN** 已登录用户在已发布词条详情页提交合规评论
- **THEN** 评论以 `in-review` 状态写入并进入审核队列，本人可见待审提示

#### Scenario: 对草稿内容发起评论

- **WHEN** 已登录用户尝试对未发布内容提交评论
- **THEN** 系统拒绝写入，不泄露该草稿存在

#### Scenario: 未登录用户查看评论区

- **WHEN** 未登录访客浏览已审核通过的评论
- **THEN** 评论正常只读展示，写操作入口显示登录引导

#### Scenario: 本人编辑评论后重新审核

- **WHEN** 作者编辑一条已公开的评论并提交
- **THEN** 评论回到 `in-review` 状态，仅本人可见待审提示，经管理员通过后重新公开

#### Scenario: 回复仅允许指向顶层评论

- **WHEN** 已登录用户尝试回复一条回复，或回复其他目标下的评论
- **THEN** 系统拒绝写入并返回通用错误

#### Scenario: 本人删除评论

- **WHEN** 作者删除自己的评论
- **THEN** 该评论标记为 `deleted`，不再出现在任何公开评论列表与计数中

### Requirement: 点赞与表情反应

系统 SHALL 允许已登录用户对已发布内容与已公开评论添加或取消「有用 / 赞同 / 有疑问」反应，按目标聚合计数且每用户每目标每类型至多一次。

#### Scenario: 添加与取消反应

- **WHEN** 用户点击「有用」后再点击一次取消
- **THEN** 聚合计数先加 1 后减 1，不产生重复计数

#### Scenario: 对草稿内容或待审评论添加反应

- **WHEN** 已登录用户对草稿内容或未公开评论提交反应
- **THEN** 系统拒绝写入且不泄露该目标存在

### Requirement: 收藏、关注与分享卡片

系统 SHALL 允许已登录用户收藏已发布内容、关注助手或话题，并提供带标题、摘要与规范链接的图文分享卡片及复制链接操作；收藏与关注列表仅本人可见。

#### Scenario: 收藏与取消收藏

- **WHEN** 用户收藏一条已发布内容并在本人访问的个人主页查看
- **THEN** 收藏列表包含该内容；取消收藏后移除

#### Scenario: 他人访问个人主页不展示收藏与关注

- **WHEN** 其他访客或未登录用户访问某成员的个人主页
- **THEN** 页面不展示该成员的收藏与关注列表，仅展示资料、徽章与公开统计

#### Scenario: 分享卡片生成

- **WHEN** 访客点击分享操作
- **THEN** 展示包含标题、摘要与可复制规范链接的图文卡片，复制成功有明确反馈

#### Scenario: 关注助手或话题

- **WHEN** 已登录用户在已发布助手档案或已发布话题页面点击关注
- **THEN** 关注记录写入并在助手或话题页面更新关注计数；取消关注后移除

### Requirement: 贡献数与徽章等级

系统 SHALL 按用户处于 `published` 状态的评论（含楼中回复）与话题数量计算贡献数，并用其计算个人主页徽章等级；`in-review`、`hidden`、`deleted` 记录不计入。

#### Scenario: 贡献数驱动徽章

- **WHEN** 用户有一条评论经审核通过变为 `published`
- **THEN** 其个人主页贡献数加 1，徽章按 `computeCommunityBadge` 重新计算

#### Scenario: 未通过或被隐藏内容不计贡献

- **WHEN** 用户的评论处于 `in-review`、被管理员 `hidden` 或本人 `deleted`
- **THEN** 该记录不计入贡献数

