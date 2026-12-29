# Brainstorm Summary — community-identity-and-auth

- Change: `community-identity-and-auth`
- Phase: design
- Status: 用户已确认方案 A、架构与数据流、页面交互、徽章规则、测试策略与 Spec Patch，Design Doc 已据此定稿。

## 澄清结论

| 问题 | 用户裁决 |
| --- | --- |
| 两张社区表如何落地（现有 `migrate.ts` 执行 Drizzle SQL + `_journal.json`） | 两者结合：`lib/db/schema.ts` + `drizzle/0002_*.sql` 与 `_journal.json` 条目 + `lib/db/migrate.ts` 启动期幂等补表守护 |
| `SiteHeader` 是客户端组件，登录态如何获取 | 根布局 `app/layout.tsx` 服务端读取会话并把最小用户视图透传给 `SiteHeader`；全站页面转为动态渲染 |
| 尚无评论/收藏/话题贡献表，`/members/[username]` 徽章如何计算 | 固定初始态「新成员」（贡献数 0）+ 预留纯函数 `computeCommunityBadge(contributionCount)` |
| 注册/登录/登出表单形态 | Server Actions + `useActionState` |
| 会话存储方案 | 方案 A：`community_sessions` 存随机 token 的 SHA-256 哈希，HttpOnly Cookie 存不透明 token |

## 已确认的安全与交互口径

- Cookie：`totalk_community`，`HttpOnly; SameSite=Lax; Path=/`，生产 `Secure`，7 天有效期；与 `totalk_admin` 完全隔离。
- 密码：`scrypt$<salt>$<hash>`，Node `crypto.scrypt` + 16 字节随机盐 + `timingSafeEqual`；长度 8–128 且含字母与数字。
- 登录失败：15 分钟窗口内 5 次内存限流，统一「账号或密码错误」文案防账号枚举；注册重复邮箱/用户名按字段提示。
- 权限：社区账号不获得 `/admin` 审核或发布权限；未登录访客只读公开内容；`lib/admin-session.ts` 与 `publishedOnly()` 不动。
- 徽章档位：0 →「新成员」，1–4 →「贡献者」，5–19 →「活跃贡献者」，≥20 →「资深评测员」。
- 页面：`/login`、`/register`、`/members/[username]`；导航桌面与移动端一致呈现登录态。
- 测试：密码/校验/限流/会话/迁移幂等/徽章纯函数单测 + 导航与权限隔离组件测试 + `npm test` / `typecheck` / `lint` / `build`。

## 下一步

写入 `docs/superpowers/specs/2026-12-27-community-identity-and-auth-design.md` 与 Spec Patch，登记 `design_doc`，刷新 handoff hash，通过 design guard 后进入 build。
