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

1. **SQLite 新增 `community_users` 与 `community_sessions` 表**：沿用 Drizzle schema + 幂等迁移（`lib/db/migrate.ts`），不引入新数据库或 ORM。会话表存随机 token 的 SHA-256 哈希、用户 ID 与过期时间；Cookie 为 `HttpOnly`、`SameSite=Lax`、生产 `Secure`。
2. **密码哈希用 Node 内置 `crypto.scrypt` + 随机盐 + `timingSafeEqual`**：避免新增原生依赖；存储格式 `scrypt$<salt>$<hash>`。理由：Node ≥20 内置、抗 GPU 破解成本可控。备选：`bcryptjs` → 需新增依赖。
3. **Server Actions 每次重新校验会话**：与 `app/admin/(protected)/actions.ts` 的鉴权模式一致；注册/登录失败返回统一文案防账号枚举，连续失败做简单内存限流。
4. **徽章等级由只读聚合计算**：基于用户已通过审核的贡献数计算等级与徽章，避免引入写放大；在尚无互动数据时展示「新成员」初始态。
5. **用户名/昵称展示与邮箱隔离**：公开页面仅展示昵称与 `@username`，不暴露邮箱。

## Risks / Trade-offs

- [会话表与管理员 Cookie 命名冲突] → 使用独立 Cookie 名与路径，互不读取。
- [SQLite 并发写入与迁移幂等] → 沿用 WAL 与既有迁移记录表；迁移脚本可重复执行。
- [无邮箱验证导致虚假注册] → 本期限额与审核兜底，邮箱验证列为后续可选项。

## Migration Plan

新增两张表，迁移命令幂等；上线前备份 `data/totalkai.db`，旧站只读内容不受影响。回退需保留表或执行受控删表备份。

## Open Questions

密码强度阈值与限流窗口在 build 阶段按安全基线确定。
