# community-identity-and-auth 最终审查与复查记录

- Change: `community-identity-and-auth`
- Review mode: `standard`（一次最终轻量审查 + 最多一轮自动修复 + 一次复查）
- Base: `ef0ecddcad1f35977f6df8efe03ec8bc42efec22`
- 修复提交: `2b4b812`（父提交 `d2b89a8`）
- 审查包: `.superpowers/sdd/review-ef0ecdd..d2b89a8.diff`、`.superpowers/sdd/review-d2b89a8..2b4b812.diff`
- 修复报告: `.superpowers/sdd/final-fix-report.md`

## 首轮最终审查

审查范围：33 个源码/测试文件；硬约束（`lib/admin-session.ts`、`publishedOnly()`、`app/admin/**`、`scripts/seed-*.ts`、`package.json`、无新增依赖、草稿隔离、Cookie 隔离、公开视图无邮箱/哈希）全部核对通过。

发现：
- **Critical：0**
- **Important：2**
  - I1 登录限流客户端标识取 `x-forwarded-for` 首段（nginx 为 `$proxy_add_x_forwarded_for`，客户端可伪造）且回退 `user-agent`；失败计数 Map 过期条目仅在再次访问时清理，可被随机 key 撑大。
  - I2 登录短路求值跳过不存在/禁用账号的 `scrypt` 校验，形成账号与禁用状态时序枚举。
- **Minor：9**（M1 注册唯一约束竞态未映射字段错误；M2 生产连接未显式开启 `foreign_keys`；M3 登录/注册互链热区不足 44px；M4 登录 `fieldErrors` 未渲染与 aria 关联；M5 登录输入缺少长度上限；M6 成员页日期按 UTC 截断；M7 根布局会话读取异常无兜底；M8 部分测试断言失真/覆盖不足；M9 成员页重复查询与大小写别名路由）

## 集中修复（`2b4b812`）

- I1：`clientId()` 改为优先 `x-real-ip`，其次 `x-forwarded-for` 末段，否则 `'unknown'`；禁用 XFF 首段与 `User-Agent` 作为标识。限流 Map 增加惰性过期清扫、5000 key 上限与最旧条目淘汰，并保留单实例内存限流注释。
- I2：新增合法格式 `DUMMY_PASSWORD_HASH`，不存在/禁用账号同样执行等价 `verifyPassword` 后再合并判断；保持统一文案、失败计数与 Cookie/redirect 顺序。
- M1：注册 INSERT 捕获 `SQLITE_CONSTRAINT_UNIQUE` 并按约束映射 `fieldErrors.email` / `fieldErrors.username`，其它异常原样抛出。
- M2：`lib/db/client.ts` 显式 `foreign_keys = ON`，并新增真实连接级联删除测试（注：better-sqlite3 11.x 默认已开启，故该项无 RED，属防御性加固）。
- M3：登录/注册互链加 `inline-flex min-h-11 items-center`。
- M4：登录表单渲染 `fieldErrors`（`role="alert"`、`aria-invalid`、`aria-describedby`），认证失败仅显示统一文案。
- M5：登录 schema 账号限 254、密码限 128；超限返回字段校验错误，不查库、不计失败、不调用 `scrypt`。
- M6：成员页注册日期改用 `Asia/Shanghai` 时区的 `Intl.DateTimeFormat.formatToParts` 输出 `YYYY-MM-DD`。
- M7：`app/layout.tsx` 仅对 `getCurrentUser()` try/catch，记录原错误并降级匿名态，不影响子内容渲染错误传播。
- M8：重写「成功登录清除计数」为同一规范化账号 + 同一客户端 key 的真实序列断言，补充不同账号/不同客户端隔离、伪造 XFF 首段共享计数、`x-real-ip` 优先等测试。

## 复查结论

- I1、I2、M1–M8：全部「已修复」，逐项证据见 `.superpowers/sdd/final-fix-report.md` 与复查结论。
- 新发现：Critical 0 / Important 0 / Minor 1（登录输入校验失败时顶部通用文案与字段提示同时显示，不泄露账号信息，记为后续优化）。
- M9 与未覆盖交互测试（移动端菜单展开自动化、jsdom 表单交互）接受为 Minor 记录项：浏览器 375×812 手工复核已覆盖展开/登出/44px 热区；引入 jsdom/Testing Library 超出本次零依赖范围，服务端行为已由 Actions 测试覆盖。
- 复查同时独立运行 6 个相关测试文件 / 33 项全部通过。

**最终结论：复查通过，无需再修。**

## Fresh 构建验证后的补充修复（`e24ea63`）

`review_mode: standard` 复查通过后，主会话最终 `npm run build` 暴露 M7 兜底 catch 会吞掉 Next `DYNAMIC_SERVER_USAGE` 控制流异常，导致构建日志刷出多条「读取社区登录态失败，降级为匿名访问」。补充提交 `e24ea63` 在 `app/layout.tsx` catch 中先调用 `next/navigation` 的 `unstable_rethrow(error)` 再记录并降级，并新增 `tests/app/root-layout.test.tsx` 用例断言 `DYNAMIC_SERVER_USAGE` 原样抛出且不触发降级日志。修复后 `npm test` 57 文件 / 288 项通过，`typecheck`、`lint`、`build` 通过且构建日志不再出现降级错误。
