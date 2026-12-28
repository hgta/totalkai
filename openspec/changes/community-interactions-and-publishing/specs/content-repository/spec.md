## ADDED Requirements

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
