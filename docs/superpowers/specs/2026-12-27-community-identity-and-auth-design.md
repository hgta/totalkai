---
comet_change: community-identity-and-auth
role: technical-design
canonical_spec: openspec
archived-with: 2026-12-27-community-identity-and-auth
status: final
---

# 社区身份与认证 · 技术设计

## 1. 目标与边界

在 `visual-design-system-and-shell` 已落地的「前沿数据编辑部」token 体系上，为普通读者建立独立、可信的注册登录与身份体系，为后续评论、收藏、话题与众测投票提供用户主体。

- **硬边界**：不改 `lib/admin-session.ts`（`totalk_admin` Cookie 与 HMAC 鉴权）、不改 `content_items.status` 审核流转与 `lib/queries.ts` 的 `publishedOnly()`、不发布 6 份草稿助手档案 / 3 篇文章 / 54 条 demo 评分、不新增运行时依赖、不接入第三方 OAuth 或邮箱验证外发服务。
- **权限口径**：社区账号不获得任何 `/admin` 审核或发布权限；未登录访客继续只读浏览全站已发布内容。
- **视觉口径**：颜色仅来自 `tailwind.config.ts` 的 `theme.extend`，深底使用 `*Light` token，交互控件热区 ≥44px 并保留 `focus-ring`。

## 2. 架构与数据流

```
                     ┌──────────────────────────────────────┐
                     │ app/layout.tsx (Server Component)    │
                     │   getCurrentUser()                   │
                     └──────────────┬───────────────────────┘
                                    │ CommunityUserView | null
                                    ▼
                     components/site-header.tsx ('use client')
                                    │ 登录/注册 或 用户菜单 + 登出表单
                                    ▼
 app/login, app/register ──► Server Actions ──► lib/community-auth.ts
   (useActionState)                  │              │
                                     │              ▼
                         lib/community-validation.ts  community_sessions (token_hash)
                         lib/community-password.ts    community_users (password_hash)
```

- **根布局透传**：`app/layout.tsx` 改为 `async`，在服务端调用 `getCurrentUser()`，把最小视图 `CommunityUserView { id, username, nickname, avatarSeed, bio, createdAt }` 传给 `SiteHeader`。调用 `cookies()` 使全站页面从静态 ○ 转为动态 ƒ（含 `/about`），这是读取登录态的必要代价；页面不得缓存用户数据到客户端模块状态。
- **会话校验单一入口**：所有社区写操作 Server Action 入口调用 `getCurrentUser()` 重新校验；页面 Layout 守卫不覆盖 Server Action 这一独立公开 POST 端点。
- **示例与草稿隔离不变**：社区身份不参与公开内容的筛选与聚合，`/members/[username]` 不展示任何内容贡献列表（本变更尚无贡献表）。

## 3. 数据模型与迁移

### 3.1 Drizzle schema（`lib/db/schema.ts`）

| 表 | 列 | 约束与索引 |
| --- | --- | --- |
| `community_users` | `id` text PK（UUID）、`email` text（统一小写）、`username` text（小写字母数字下划线）、`nickname` text、`password_hash` text、`avatar_seed` text、`bio` text、`status` text（`active` / `disabled`，默认 `active`）、`created_at` integer（毫秒）、`updated_at` integer（毫秒） | `community_users_email_unique`、`community_users_username_unique`；`bio` 服务端限 200 字 |
| `community_sessions` | `token_hash` text PK（SHA-256 hex）、`user_id` text FK → `community_users.id`（`ON DELETE CASCADE`）、`expires_at` integer（毫秒）、`created_at` integer（毫秒） | `community_sessions_user_idx`、`community_sessions_expires_idx` |

两张表均属于社区身份域，不引用 `content_items.id`；`password_hash` 与 `email` 只出现在认证模块，不进入任何公开查询或序列化视图。

### 3.2 迁移落地（两者结合）

1. 在 `lib/db/schema.ts` 声明两张表与索引，作为类型与查询的单一真相源。
2. 新增 `drizzle/0002_community_identity.sql` 与 `drizzle/meta/_journal.json` 的 `idx: 2` 条目，语句风格与 `0000/0001` 一致（`--> statement-breakpoint` 分隔），由 `migrate(db, { migrationsFolder })` 正常执行。
3. `lib/db/migrate.ts` 导出 `ensureCommunityTables(db)` 启动期幂等补表守护：以 `CREATE TABLE IF NOT EXISTS` 与 `CREATE INDEX IF NOT EXISTS` 补齐两张表及索引，供 `npm run db:migrate` 与 `instrumentation.ts` 的启动迁移路径共同调用；Drizzle journal 负责版本记录，守护负责已有库/journal 不同步时的兜底，二者不冲突。
4. 上线前备份 `data/totalkai.db`；旧站只读内容表与 `content_items.status` 不受影响。回退保留表或在备份基础上受控删表。

## 4. 认证与会话核心

### 4.1 密码哈希（`lib/community-password.ts`）

- 格式：`scrypt$<saltHex>$<hashHex>`，16 字节 `crypto.randomBytes` 盐，显式 `crypto.scrypt` 参数 `N=16384, r=8, p=1, keylen=64`。
- 校验：`verifyPassword(plain, stored)` 解析格式后用 `crypto.timingSafeEqual` 比较定长 Buffer；格式非法或长度不符返回 `false`，不抛异常、不区分「用户不存在」与「密码错误」。

### 4.2 会话（`lib/community-auth.ts`）

- Cookie 名 `totalk_community`，与 `totalk_admin` 完全独立，互不读取。属性：`HttpOnly`、`SameSite=Lax`、`Path=/`、`maxAge = 60 * 60 * 24 * 7`（7 天），`Secure` 仅在 `NODE_ENV === 'production'` 开启。
- `createSession(userId)`：生成 32 字节随机 token（base64url），将 `createHash('sha256').update(token).digest('hex')` 写入 `community_sessions`，`expires_at = now + 7d`，返回原始 token 供 Cookie 设置；数据库只存哈希，Cookie 泄露或库被读均不能直接复用对方会话。
- `getCurrentUser()`：读取 Cookie → 哈希 → 联表查询 `community_sessions` 与 `community_users`，要求 `expires_at > now` 且 `status = 'active'`，返回 `CommunityUserView | null`；无 Cookie、篡改 token、过期与禁用用户均返回 `null`。
- `revokeSession(token)` 删除对应会话行并清除 Cookie；过期会话在读取时顺带清理，避免无限增长。

### 4.3 校验与限流（`lib/community-validation.ts`）

- 邮箱：zod 格式校验并统一转小写，长度 ≤254。
- 用户名：`^[a-z0-9_]{3,24}$`（注册时统一小写），唯一。
- 昵称：去首尾空白后 1–24 字符；简介：≤200 字符；`avatar_seed` 由用户 `id` 派生，不接收外部输入。
- 密码强度：8–128 字符且同时包含字母与数字。
- 登录失败限流：以「客户端标识 + 规范化账号」为键的进程内 `Map`，15 分钟窗口内最多 5 次失败；达到阈值后返回统一限流提示（与「账号或密码错误」同文案，防账号枚举），成功登录清除计数。单实例内存实现，多实例部署时后续替换为共享存储；在文件中注明该限制。

## 5. 页面与交互

| 路由 / 组件 | 职责 | 可访问性与视觉 |
| --- | --- | --- |
| `app/register/page.tsx` | 邮箱、用户名、昵称、密码表单 + Server Action；唯一性冲突按字段提示；成功后创建用户与会话并跳转首页 | `useActionState` 管理 pending/fieldErrors，`<label>` 绑定、错误 `role="alert"`、`min-h-11` 热区 |
| `app/login/page.tsx` | 账号（邮箱或用户名）+ 密码表单 + Server Action；统一「账号或密码错误」文案 | 同上；失败时不清空账号输入 |
| `app/(community)/actions.ts`（或就近 `actions.ts`） | `'use server'`；注册/登录/登出动作，每个写操作重新校验会话，成功后再 `cookies().set/delete` 与 `redirect()` | 动作不在前端暴露密码哈希与数据库错误原文 |
| `components/site-header.tsx` | 新增 `user: CommunityUserView \| null` 属性；未登录显示 `/login`、`/register`，已登录显示昵称入口（`/members/[username]`）与登出表单 | 桌面端与移动端菜单呈现一致；复用现有 `min-h-11`、`focus-ring` 与深底 `*Light` token |
| `app/members/[username]/page.tsx` | Server Component；按用户名查活跃用户，不存在返回 `notFound()`；展示昵称、`@username`、确定性 `CoverArt` 头像标识、简介、徽章/等级与注册日期 | `generateMetadata` 使用昵称；页面 HTML 与 RSC payload 均不含 `email`、`password_hash`、`token_hash` |

- **徽章纯函数**（`lib/community-badge.ts`）：`computeCommunityBadge(contributionCount: number)` 返回 `{ label, level, tone }`，档位为 `0` →「新成员」、`1–4` →「贡献者」、`5–19` →「活跃贡献者」、`≥20` →「资深评测员」；非法或负输入按 `0` 处理。本变更尚无评论/收藏/话题贡献表，页面固定以 `0` 调用该函数展示初始态；后续互动变更接入「已审核通过的有效贡献数」时无需改页面结构。
- **头像标识**：复用 `CoverArt` 的 FNV-1a 确定性 SVG，以 `avatar_seed` 为 `seed`，零外链图片、无隐私泄露。

## 6. 权限隔离与风险处置

- **社区账号 ≠ 管理员**：`/admin` 布局与全部管理 Server Actions 仍只读取 `totalk_admin` 与 `verifyAdminAction`；社区 Cookie 不会通过管理员校验，社区用户不会写入任何 `content_items` 状态。
- **访客只读不变**：未登录用户访问已发布词条、对比页与方法论页不出现异常；`publishedOnly()` 未改动。
- **全站动态渲染**：根布局读 Cookie 导致静态页变动态 ƒ；通过只查必要字段和无客户端用户缓存控制开销，不为此回退到客户端鉴权。
- **SQLite 并发与迁移幂等**：沿用 WAL 模式；`ensureCommunityTables` 使用 `IF NOT EXISTS` 且不含数据写操作；上线前备份数据库。
- **无邮箱验证**：本期限流与账号状态字段兜底，邮箱验证列为后续可选项。
- **无可视化 token 漂移**：新增页面只使用 `theme.extend` 与既有 `CoverArt` / `focus-ring`。

## 7. 测试策略

- **纯函数与核心单测**：`scrypt` 格式与加盐唯一性、正确/错误密码与畸形存储串；邮箱/用户名/昵称/密码强度边界；15 分钟 5 次限流与成功重置；会话创建、读取、过期、撤销、篡改 Cookie 与禁用用户；Cookie 属性（HttpOnly / SameSite=Lax / Path=/ / 生产 Secure）；徽章四档边界与负值输入。
- **迁移幂等测试**：在空库与已有 `0000/0001` 的库副本上重复执行 `ensureCommunityTables`，断言两张表与索引存在且数据不丢失。
- **页面与隔离测试**：`SiteHeader` 匿名与登录态（桌面与移动端）渲染；登录/注册表单成功与失败 `useActionState` 行为；`/members/[username]` 展示徽章且不含邮箱/哈希、未知用户 404；持 `totalk_community` Cookie 访问 `/admin` 被拒，持 `totalk_admin` Cookie 不产生社区登录态。
- **全量验证**：`npm test`、`npm run typecheck`、`npm run lint`、`npm run build` 全绿；1280×800 与 375×812 下导航与登录表单无横向溢出。

## 8. Spec Patch

1. `openspec/changes/community-identity-and-auth/design.md`：Decision 1 细化为「Drizzle `0002` 迁移 + `migrate.ts` 启动期幂等补表守护」；Decision 4 细化为「固定 0 贡献初始态 + `computeCommunityBadge` 纯函数预留」；Open Questions 收敛为已定稿的密码强度（8–128 且含字母与数字）与限流窗口（15 分钟 5 次）。
2. `openspec/changes/community-identity-and-auth/specs/community-identity/spec.md`：在「新用户初始徽章」Scenario 后补充四档徽章纯函数与当前固定 0 贡献口径的 Scenario，明确后续由已审核通过贡献驱动。
