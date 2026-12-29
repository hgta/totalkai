# community-identity-and-auth 全量验证报告

- Change: `community-identity-and-auth`
- 分支: `feature/20261227/community-identity-and-auth`
- 设计基线: `ef0ecddcad1f35977f6df8efe03ec8bc42efec22`
- 验证提交: `7e4d1a0`（实现至 `e24ea63`）
- 验证日期: 2026-12-27
- 验证模式: `full`（10 个任务 / 2 个 delta capability / 41 个改动文件）
- 结论: **PASS**（四条全量命令退出码均为 0；OpenSpec 7 项检查全 PASS；两档视口与权限隔离复核通过；最终审查与复查 Critical 0 / Important 0）

## 1. 四条全量命令（verify 阶段 fresh 执行）

| 命令 | 结果 | 输出摘要 |
| --- | --- | --- |
| `npm test` | PASS | `Test Files 57 passed (57)`；`Tests 288 passed (288)`（基线 45 文件 / 227 项 → 本次新增 12 个测试文件 / 61 项）；仅有既有 Vite CJS deprecation 提示 |
| `npm run typecheck` | PASS | `tsc --noEmit` 退出码 0，无错误输出 |
| `npm run lint` | PASS | `next lint` 输出 `✔ No ESLint warnings or errors`（含既有 `next lint` 弃用提示） |
| `npm run build` | PASS | `✓ Compiled successfully in 3.7s`；`✓ Generating static pages (9/9)`；除 `/robots.txt` 为 `○` 静态外，其余页面与路由均因根布局 `cookies()` 呈现动态 `ƒ`，符合设计预期；构建日志无「读取社区登录态失败」降级错误 |

补充说明：

- TDD 证据：Task 1–10 均按 RED → GREEN 执行并记录于 `.superpowers/sdd/task-1..10-report.md`；Task 10 先创建 `tests/lib/community-verification.test.ts` 运行得到 `ENOENT`（RED），报告写入后通过（GREEN）。
- Fresh 构建曾暴露 M7 兜底 catch 吞掉 Next `DYNAMIC_SERVER_USAGE` 控制流异常，已在 `e24ea63` 用 `unstable_rethrow` 修正并补测试；随后重新执行本表四条命令全部通过。
- 已知基线问题（非本次引入）：默认 webpack 模式 `npm run dev` 会因 `instrumentation.ts` 动态导入 `better-sqlite3` 在 edge bundle 报 `Can't resolve 'fs'`；本地页面复核使用生产构建产物 `next start -p 3210`（临时数据库 + 命令行内联 `DATABASE_PATH`、`SITE_URL=https://totalk.ai`、`ADMIN_PASSWORD`、`SESSION_SECRET`），未修改 `instrumentation.ts`、`next.config` 或新建 `.env.local`。
- 页面复核使用的数据库为一次性临时库（`.superpowers/sdd/tmp-verify/totalkai.db`，启动时自动迁移与补齐 41 条内容），复核完成后已停止服务并删除临时目录；仓库内 `data/totalkai.db` 未写入、未被替换。

## 2. OpenSpec 完整验证（7 项）

| 检查项 | 结果 | 证据 |
| --- | --- | --- |
| 1. tasks.md 全部完成 | PASS | 10/10 `[x]`（`openspec instructions apply` 输出 `complete: 10, remaining: 0`）；Superpowers plan 全部 Step / Self-Review 已勾选 |
| 2. 符合 `design.md` 高层设计 | PASS | Drizzle 两表 + `0002_community_identity.sql` + `_journal.json` + `ensureCommunityTables` 启动期幂等守护；`scrypt$<salt>$<hash>` + `timingSafeEqual`；SHA-256 会话 Token + `totalk_community` Cookie；Server Actions 每次校验；徽章纯函数固定 0；公开页只显示昵称与 `@username` |
| 3. 符合 Design Doc | PASS | `docs/superpowers/specs/2026-12-27-community-identity-and-auth-design.md` §2–§7 全部落地；`actions.ts` 拆分 `form-state.ts` + `server-actions.ts` 保持导出契约（属于实现细节，不改变设计决策） |
| 4. 能力规格场景全部通过 | PASS | `community-identity` 9 个 Scenario + `site-navigation` 2 个 Scenario 均有实现与测试/页面复核覆盖（见 §5） |
| 5. proposal.md 目标已满足 | PASS | 注册/登录/登出、安全会话、全局导航登录态、`/members/[username]` 与徽章等级、与 `/admin` 权限隔离均交付；未发布任何草稿内容 |
| 6. delta spec 与 Design Doc 无矛盾 | PASS | Spec Patch 已一致（迁移方式、徽章纯函数与四档位、密码 8–128 含字母数字、15 分钟 5 次限流）；无未记录的 Spec 漂移 |
| 7. 关联设计文档可定位 | PASS | `design_doc: docs/superpowers/specs/2026-12-27-community-identity-and-auth-design.md`，frontmatter `comet_change`/`role`/`canonical_spec` 完整 |

## 3. 视口复核（1280×800 与 375×812）

通过内置浏览器打开生产构建并借助 CDP 设备指标切换两档视口，逐项核对：

| 检查项 | 1280×800 | 375×812 |
| --- | --- | --- |
| 横向溢出（`scrollWidth <= innerWidth`） | PASS：`/login`、`/register`、`/`、`/members/verify_member_01`、`/wiki`、`/compare`、`/methodology` 均 `scrollWidth=1265 <= 1280` | PASS：上述页面均 `scrollWidth=375 <= 375` |
| `/login`、`/register` 的 `<label>` 绑定 | PASS：`login-account`→「邮箱或用户名」、`login-password`→「密码」；`register-email/username/nickname/password` 分别绑定「邮箱 / 用户名 / 昵称 / 密码」 | PASS：同一组绑定关系与标签文案 |
| 字段错误 `role="alert"` | PASS：注册非法输入返回总提示「请检查填写内容」与 `register-email-error`「邮箱格式不正确」、`register-username-error`「用户名需为 3–24 位小写字母、数字或下划线」、`register-password-error`「密码至少 8 位」，均带 `role="alert"` 且 `aria-invalid=true` | PASS：表单错误容器与控件结构一致，样式未溢出 |
| 登录失败保留账号输入 | PASS：提交 `verify_nobody` 后返回 `role="alert"`「账号或密码错误」，`#login-account` 值仍为 `verify_nobody`，按钮恢复可用 | 同组件布局与 1280 一致 |
| 按钮与输入框热区 ≥ 44px | PASS：登录/注册输入框与提交按钮高度均为 44px；头部导航项、登录/注册、昵称、退出登录均为 44px；登录/注册互链补 `min-h-11` | PASS：输入框、提交按钮、菜单按钮、移动端菜单导航项与退出登录均为 44px；输入框宽 294px |
| 键盘 Tab 可见 `focus-ring` | PASS：所有交互控件携带 `focus-ring` 类，`globals.css` 定义 `focus-visible` 2px 环；通过 CDP `CSS.forcePseudoState` 强制 `:focus-visible` 后测得 `box-shadow: rgb(246,248,252) 0 0 0 2px, rgb(59,91,219) 0 0 0 4px`、`outline-style: solid`。说明：内置浏览器面板窗口 `document.hasFocus()` 为 false，无法用真实 Tab 键驱动焦点环，故以强制 `:focus-visible` 伪类加样式规则核验，未伪造键盘结果 | 同左（同一套全局样式与控件类） |
| `SiteHeader` 匿名状态 | PASS：显示 `/login`（登录）与 `/register`（注册），并保留 7 个既有导航项 | PASS：展开移动端菜单后显示 7 个既有导航项 + 登录、注册，均 44px，`aria-expanded` 由 false 变 true |
| `SiteHeader` 登录状态 | PASS：注册后跳转 `/`，头部显示昵称「验证用户」链接 `/members/verify_member_01` 与「退出登录」 | PASS：展开移动端菜单后同样显示昵称链接与「退出登录」；点击「退出登录」后回到匿名态 |
| `/members/[username]` 内容 | PASS：标题与 `h1` 为「验证用户」，展示 `@verify_member_01`、`Lv.` + 「新成员」徽章、「加入日期：2026-12-27」、确定性 `CoverArt` 内联 SVG（`role="img"`、`aria-label="验证用户 的确定性头像标识"`） | PASS：同样展示昵称、`@username`、徽章、注册日期与内联 SVG，页面宽度 375 无溢出 |
| 未知用户 | PASS：`/members/no_such_user_xyz` 返回 `404` | 同路由行为由服务端一致返回 |
| 外链图片 | PASS：上述页面 DOM 中 `<img>` 数量均为 0，全部请求均指向 `http://localhost:3210`；`app/` 与 `components/` 源码中无 `<img>`、`next/image` | PASS：375 视口下同样 `<img>` 为 0、无外链图片请求 |

## 4. 权限隔离与数据安全复核

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 持 `totalk_community` Cookie 访问 `/admin` | PASS | `GET /admin` 返回 `307 Temporary Redirect`，`location: /admin/login`；跟随重定向最终 `200` 落在 `/admin/login` |
| 仅持 `totalk_admin` Cookie | PASS | `GET /admin` 返回 `200`；`GET /` 页面仍显示「登录 / 注册」且不含昵称、不含「退出登录」、不含 `/members/` 链接，不产生社区登录态 |
| 持 `totalk_community` Cookie 访问站点 | PASS | `GET /` 显示昵称「验证用户」、「退出登录」与 `/members/verify_member_01`，不显示「登录」与 `/register` |
| 匿名访客 | PASS | `GET /` 显示 `/login`、`/register`；`/wiki`、`/compare`、`/methodology` 均返回 `200`，可只读浏览已发布内容 |
| 成员页敏感信息 | PASS | `/members/verify_member_01` 的 HTML 与 `RSC: 1` 载荷（12991 字节）中邮箱、`password_hash`、`token_hash`、`scrypt$` 计数均为 0 |
| 受保护文件无改动 | PASS | `git diff --stat ef0ecdd..HEAD -- lib/admin-session.ts lib/queries.ts app/admin scripts/seed-content.ts scripts/seed-data.ts package.json package-lock.json` 输出为空 |
| 无硬编码密钥 | PASS | 新增源码仅使用既有 `getEnv()` 凭据与 `process.env.NODE_ENV`；无硬编码密码、密钥、令牌 |
| 临时数据清理 | PASS | 复核用临时库目录已删除，`data/totalkai.db` 未被测试账号污染 |

## 5. 规格场景覆盖

- `community-identity`：
  - 社区账号注册与登录：新用户注册成功（`tests/app/community-actions.test.ts` 断言补哈希、Cookie、跳转 `/`）；重复邮箱或用户名（Action 前置查重 + 并发唯一约束映射字段错误）；错误密码登录（统一文案、限流计数、`clearLoginFailures`）；登出失效（服务端会话删除、Cookie 清除、之后 `getCurrentUser()` 为 null）。
  - 会话鉴权与管理员权限隔离：未登录访问公开内容（`tests/lib/community-isolation.test.ts` + 既有公开页测试）；社区账号访问 `/admin` 按管理员鉴权拒绝（布局守卫与隔离测试 + 浏览器 307 证据）。
  - 个人主页与徽章等级：访问个人主页展示昵称/头像/徽章且不含邮箱（`tests/app/members-page.test.tsx` + 页面复核）；新用户初始徽章「新成员」；徽章四档纯函数（`tests/lib/community-badge.test.ts`）。
- `site-navigation`：未登录导航显示登录/注册且保留 7 个既有链接（`tests/components/site-header.test.tsx`）；登录用户显示昵称入口与登出，移动端菜单同源控件（组件测试 + 375×812 浏览器复核）。

## 6. 审查与修复记录

- 最终轻量审查（`standard`）：首轮 Critical 0 / Important 2（I1 限流客户端标识可伪造且 Map 无界、I2 登录短路时序枚举）/ Minor 9；集中修复提交 `2b4b812`（I1、I2 与 M1–M8）；复查通过（Critical 0 / Important 0，仅记录 1 项不阻断 Minor 与 M9 接受项）；Fresh 构建后再补 `e24ea63`（Next 控制流异常透传）。详见 `docs/superpowers/reports/2026-12-27-community-identity-and-auth-review.md`。
- 已记录接受的 Minor：成员页 `generateMetadata` 与页面重复查询、用户名大小写别名不重定向（无安全影响）；登录输入校验失败同时显示通用文案与字段提示；移动端菜单展开与 jsdom 表单交互未做自动化测试（浏览器手工复核覆盖；引入 jsdom/Testing Library 超出本次零依赖范围）。

## 7. 上线前数据库备份

上线前执行 `bash scripts/backup-db.sh` 备份 `data/totalkai.db`（WAL 模式下脚本通过 `sqlite3 .backup` 固化副本，并清理 7 天前备份）。本次验证未执行该备份脚本、未覆盖或删除现有数据库。
