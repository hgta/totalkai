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

1. **SQLite 新增 `community_users` 与 `community_sessions` 表**：在 `lib/db/schema.ts` 声明两张表与索引，新增 `drizzle/0002_*.sql` 与 `_journal.json` 条目，并在 `lib/db/migrate.ts` 增加启动期幂等补表守护 `ensureCommunityTables`（`CREATE TABLE/INDEX IF NOT EXISTS`），覆盖 journal 与已有库不同步的场景；不引入新数据库或 ORM。会话表存随机 token 的 SHA-256 哈希、用户 ID 与过期时间；独立 Cookie `totalk_community` 为 `HttpOnly`、`SameSite=Lax`、生产 `Secure`、7 天有效期。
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
