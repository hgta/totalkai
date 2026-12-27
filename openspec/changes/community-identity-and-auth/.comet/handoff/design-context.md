# Comet Design Handoff

- Change: community-identity-and-auth
- Phase: design
- Mode: compact
- Context hash: 12b2bb44bdae912fac30eac879ea3d189440884a38fcabd04eba5baaa2854d02

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/community-identity-and-auth/proposal.md

- Source: openspec/changes/community-identity-and-auth/proposal.md
- Lines: 1-29
- SHA256: 125fcb254a764b5463ee46c28b025c284c508360e3d3bef9955bef836a1cd8ea

```md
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
```

## openspec/changes/community-identity-and-auth/design.md

- Source: openspec/changes/community-identity-and-auth/design.md
- Lines: 1-36
- SHA256: 3316e46ed6f00d6f0c61cdbbfbaa4997016fd092f8e9a004030e1101f15f2852

```md
## Context

现有 `lib/admin-session.ts` 使用签名 Cookie 保护 `/admin`，`lib/db/migrate.ts` 通过 Drizzle + SQLite 管理 schema，无社区用户概念。新增普通读者身份必须独立于此审核权限体系。

## Goals / Non-Goals

**Goals:**
- 完整注册/登录/登出与安全会话、个人主页与徽章等级展示
- 为后续评论/收藏/话题/众测提供可信用户主体

**Non-Goals:**
- 不修改管理员会话、审核流转与普通用户的发布权限
- 不接入第三方 OAuth、不走邮箱验证外发服务

## Decisions

1. **SQLite 新增 `community_users` 与 `community_sessions` 表**：在 `lib/db/schema.ts` 声明两张表与索引，新增 `drizzle/0002_*.sql` 与 `_journal.json` 条目，并在 `lib/db/migrate.ts` 增加启动期幂等补表守护（`CREATE TABLE/INDEX IF NOT EXISTS`），覆盖 journal 与已有库不同步的场景；不引入新数据库或 ORM。会话表存随机 token 的 SHA-256 哈希、用户 ID 与过期时间；独立 Cookie `totalk_community` 为 `HttpOnly`、`SameSite=Lax`、生产 `Secure`、7 天有效期。
2. **密码哈希用 Node 内置 `crypto.scrypt` + 随机盐 + `timingSafeEqual`**：避免新增原生依赖；存储格式 `scrypt$<salt>$<hash>`。理由：Node ≥20 内置、抗 GPU 破解成本可控。备选：`bcryptjs` → 需新增依赖。
3. **Server Actions 每次重新校验会话**：与 `app/admin/(protected)/actions.ts` 的鉴权模式一致；注册/登录失败返回统一文案防账号枚举，连续失败做简单内存限流。
4. **徽章等级由纯函数计算，当前固定初始态**：本变更尚无评论/收藏/话题等贡献表，个人主页固定以贡献数 `0` 调用 `computeCommunityBadge(contributionCount)` 展示「新成员」；档位为 `0` 新成员 / `1–4` 贡献者 / `5–19` 活跃贡献者 / `≥20` 资深评测员。后续互动变更接入时以已审核通过的有效贡献数驱动同一纯函数，避免写放大。
5. **用户名/昵称展示与邮箱隔离**：公开页面仅展示昵称与 `@username`，不暴露邮箱。

## Risks / Trade-offs

- [会话表与管理员 Cookie 命名冲突] → 使用独立 Cookie 名与路径，互不读取。
- [SQLite 并发写入与迁移幂等] → 沿用 WAL 与既有迁移记录表；迁移脚本可重复执行。
- [无邮箱验证导致虚假注册] → 本期限额与审核兜底，邮箱验证列为后续可选项。

## Migration Plan

新增两张表，迁移命令幂等；上线前备份 `data/totalkai.db`，旧站只读内容不受影响。回退需保留表或执行受控删表备份。

## Open Questions（已收敛）

- 密码强度：8–128 字符且同时包含字母与数字。
- 登录失败限流：15 分钟窗口内、按「客户端标识 + 规范化账号」最多 5 次，统一「账号或密码错误」文案防账号枚举。
```

## openspec/changes/community-identity-and-auth/tasks.md

- Source: openspec/changes/community-identity-and-auth/tasks.md
- Lines: 1-21
- SHA256: d9076a758d010a24cf66a7ea947a9d34a6b1c5e958c7c254159665aa1cf3c75f

```md
## 1. 数据模型与迁移

- [ ] 1.1 在 `lib/db/schema.ts` 新增 `community_users` 与 `community_sessions` 表及唯一索引、过期索引
- [ ] 1.2 确保 `lib/db/migrate.ts` 幂等执行新表迁移，并补充 schema/迁移测试

## 2. 认证与会话核心

- [ ] 2.1 新增 `lib/community-password.ts`：Node `crypto.scrypt` 加盐哈希与 `timingSafeEqual` 校验
- [ ] 2.2 新增 `lib/community-auth.ts`：会话创建/读取/撤销、Cookie 属性（HttpOnly、SameSite=Lax、生产 Secure）与当前用户读取
- [ ] 2.3 新增 `lib/community-validation.ts`：邮箱/用户名/昵称/密码强度校验与登录失败频率限制

## 3. 页面与交互

- [ ] 3.1 新增 `app/register/page.tsx`、`app/login/page.tsx` 与对应 Server Actions，失败返回统一文案
- [ ] 3.2 新增退出登录 Server Action 与用户菜单入口，接入 `components/site-header.tsx`（桌面与移动端一致）
- [ ] 3.3 新增 `app/members/[username]/page.tsx`：昵称、头像标识、徽章/等级展示，不暴露邮箱

## 4. 权限隔离与验证

- [ ] 4.1 验证社区会话与 `/admin` 管理员会话互不授予权限，未登录访客只读公开内容
- [ ] 4.2 补充密码哈希、会话、注册/登录非法输入与权限隔离测试；运行 `npm test`、`npm run typecheck`、`npm run lint`
```

## openspec/changes/community-identity-and-auth/specs/community-identity/spec.md

- Source: openspec/changes/community-identity-and-auth/specs/community-identity/spec.md
- Lines: 1-58
- SHA256: 954aefcf9ce75434727a3f7e757ed082013198cd4440d988d241432c74bd2abc

```md
## ADDED Requirements

### Requirement: 社区账号注册与登录

系统 SHALL 提供社区账号注册、登录与登出能力，使用邮箱与用户名唯一校验、加盐密码哈希存储（禁止明文），并通过 HttpOnly、SameSite=Lax 的会话 Cookie 维持登录态；登录失败 SHALL 返回统一错误文案并对连续失败做频率限制。

#### Scenario: 新用户注册成功

- **WHEN** 访客提交合法邮箱、用户名、昵称与符合强度要求的密码
- **THEN** 系统创建社区用户、写入哈希密码并设置会话 Cookie，自动进入登录态

#### Scenario: 重复邮箱或用户名注册

- **WHEN** 访客提交已存在的邮箱或用户名
- **THEN** 系统拒绝注册并提示对应字段已存在，不创建重复账号

#### Scenario: 错误密码登录

- **WHEN** 用户使用错误密码登录
- **THEN** 系统返回统一「账号或密码错误」提示并记录失败次数，不泄露账号是否存在

#### Scenario: 登出失效

- **WHEN** 登录用户执行登出
- **THEN** 服务端会话记录失效且 Cookie 被清除，后续受保护写操作被拒绝

### Requirement: 会话鉴权与管理员权限隔离

系统 SHALL 对社区写操作校验服务端会话；社区账号 SHALL 不具备 `/admin` 审核或内容发布权限，未登录访客 SHALL 可只读浏览已发布内容。

#### Scenario: 未登录访问公开内容

- **WHEN** 未登录访客浏览已发布词条或对比页
- **THEN** 内容正常展示，不出现登录错误

#### Scenario: 社区账号尝试访问管理后台

- **WHEN** 已登录社区用户访问 `/admin`
- **THEN** 系统按既有管理员鉴权拒绝访问

### Requirement: 个人主页与徽章等级

系统 SHALL 提供 `/members/[username]` 个人主页，展示昵称、头像标识与基于已审核通过贡献计算的徽章/等级；公开页面 SHALL NOT 暴露用户邮箱或密码哈希。

#### Scenario: 访问个人主页

- **WHEN** 访客访问一个已注册用户的 `/members/[username]`
- **THEN** 页面展示昵称、头像与当前徽章/等级，且不显示邮箱

#### Scenario: 新用户初始徽章

- **WHEN** 刚注册且尚无审核通过贡献的用户打开个人主页
- **THEN** 展示「新成员」初始徽章

#### Scenario: 徽章档位由贡献数纯函数计算

- **WHEN** 以贡献数 `0` / `1–4` / `5–19` / `≥20` 调用徽章计算纯函数
- **THEN** 依次返回「新成员」/「贡献者」/「活跃贡献者」/「资深评测员」；本变更尚无贡献统计表，页面固定以贡献数 `0` 展示初始态，后续互动变更以已审核通过的有效贡献数驱动同一函数
```

## openspec/changes/community-identity-and-auth/specs/site-navigation/spec.md

- Source: openspec/changes/community-identity-and-auth/specs/site-navigation/spec.md
- Lines: 1-15
- SHA256: 65c39e38e2aed3c9a781298d0408fcb1489f48fad28dc051112167fce07323c5

```md
## ADDED Requirements

### Requirement: 导航展示社区登录态

系统 SHALL 在全局导航展示登录/注册入口（未登录）或用户菜单与登出入口（已登录），桌面端与移动端行为一致，并保留既有二级页面入口。

#### Scenario: 未登录访客查看导航

- **WHEN** 未登录访客访问任意页面
- **THEN** 导航显示登录与注册入口，且既有评测导航链接均可用

#### Scenario: 登录用户查看导航

- **WHEN** 用户登录后访问任意页面
- **THEN** 导航显示昵称入口（指向个人主页）与登出操作，移动端菜单同样可用
```

