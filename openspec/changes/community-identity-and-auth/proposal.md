## Why

站点目前只有管理员会话（`lib/admin-session.ts`），读者没有身份、无法署名或沉淀贡献，评测信息的「交流分享」无从谈起。本变更建立面向普通读者的完整注册登录与身份体系，为评论、收藏、话题与众测投票提供可信主体，同时与现有 admin 审核权限严格隔离。

## What Changes

- 新增社区用户表（邮箱、用户名、昵称、密码哈希、头像标识、注册时间、状态）与会话机制（HttpOnly + SameSite Cookie、服务端会话校验、登出失效）。
- 提供注册、登录、登出页面与 Server Actions：邮箱/用户名唯一校验、密码强度与安全哈希、失败限流与通用错误提示，禁止明文存储密码。
- 全局导航呈现登录态/用户菜单；新增 `/members/[username]` 个人主页，展示昵称、头像、简介与徽章/等级。
- 用户徽章与等级规则（基于已审核通过的有效贡献计算，初始等级无需写操作即可展示）。
- 现有 `/admin` 管理员会话与内容审核权限保持独立，普通社区账号不获得任何审核或发布权限；未登录访客继续只读浏览全站公开内容。

## Capabilities

### New Capabilities
- `community-identity`: 社区账号注册/登录/登出、会话安全、个人主页与徽章等级

### Modified Capabilities
- `site-navigation`: 导航增加登录态与用户主页入口，未登录显示登录/注册入口

## Impact

- 涉及 `lib/db/schema.ts`（新增表，需按项目数据库增量约束评估 SQLite 迁移与初始化）、新增 `lib/community-auth.ts`、注册/登录/个人主页路由与组件、全局导航。
- 不改动 `lib/admin-session.ts` 的既有管理员鉴权与 `content_items.status` 审核流转。
- 依赖 `visual-design-system`；为 `community-interactions-and-publishing` 提供身份前置。

## 不拆分说明（承接拆分预检）

身份与认证是独立可验收的能力闭环，先于互动落地可避免每个互动模块各自实现身份判断。
