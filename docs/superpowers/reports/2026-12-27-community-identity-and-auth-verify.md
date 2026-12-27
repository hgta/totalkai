# community-identity-and-auth 全量验证报告

- Change: `community-identity-and-auth`（Task 10，task 4.2）
- 分支: `feature/20261227/community-identity-and-auth`
- 基线提交: `4fc90b1`（Task 9 完成）
- 验证日期: 2026-12-27
- 结论: **PASS**（四条全量命令退出码均为 0；新增测试相对基线全部通过；两档视口与权限隔离复核通过）

## 1. 四条全量命令（真实输出摘要）

| 命令 | 结果 | 输出摘要 |
| --- | --- | --- |
| `npm test` | PASS | `Test Files 56 passed (56)`；`Tests 274 passed (274)`（含基线 55 文件 / 273 项与本次新增 1 项）；存在既有 Vite CJS deprecation 提示 |
| `npm run typecheck` | PASS | `tsc --noEmit` 退出码 0，无错误输出 |
| `npm run lint` | PASS | `next lint` 输出 `✔ No ESLint warnings or errors`（含既有 `next lint` 弃用提示） |
| `npm run build` | PASS | `✓ Compiled successfully in 4.2s`；`✓ Generating static pages (9/9)`；除 `/robots.txt` 为 `○` 静态外，其余页面与路由均因根布局 `cookies()` 呈现动态 `ƒ`，符合设计预期 |

补充说明：

- TDD 证据：先创建 `tests/lib/community-verification.test.ts` 并运行 `npm test -- tests/lib/community-verification.test.ts`，因报告文件不存在报 `ENOENT: no such file or directory, open 'docs/superpowers/reports/2026-12-27-community-identity-and-auth-verify.md'`（RED）；本报告写入后同一测试通过（1 passed，GREEN）。
- 已知基线问题（非本次引入）：默认 webpack 模式 `npm run dev` 会因 `instrumentation.ts` 动态导入 `better-sqlite3` 在 edge bundle 报 `Can't resolve 'fs'`；本地页面复核使用生产构建产物 `next start -p 3210`（临时数据库 + 命令行内联 `DATABASE_PATH`、`SITE_URL=https://totalk.ai`、`ADMIN_PASSWORD`、`SESSION_SECRET`），未修改 `instrumentation.ts`、`next.config` 或新建 `.env.local`。
- 页面复核使用的数据库为一次性临时库（`.superpowers/sdd/tmp-verify/totalkai.db`，启动时自动迁移与补齐 41 条内容），复核完成后已停止服务并删除临时目录；仓库内 `data/totalkai.db` 未写入、未被替换。

## 2. 视口复核（1280×800 与 375×812）

通过内置浏览器打开生产构建并借助 CDP 设备指标切换两档视口，逐项核对：

| 检查项 | 1280×800 | 375×812 |
| --- | --- | --- |
| 横向溢出（`scrollWidth <= innerWidth`） | PASS：`/login`、`/register`、`/`、`/members/verify_member_01`、`/wiki`、`/compare`、`/methodology` 均 `scrollWidth=1265 <= 1280` | PASS：上述页面均 `scrollWidth=375 <= 375` |
| `/login`、`/register` 的 `<label>` 绑定 | PASS：`login-account`→「邮箱或用户名」、`login-password`→「密码」；`register-email/username/nickname/password` 分别绑定「邮箱 / 用户名 / 昵称 / 密码」 | PASS：同一组绑定关系与标签文案 |
| 字段错误 `role="alert"` | PASS：注册非法输入返回总提示「请检查填写内容」与 `register-email-error`「邮箱格式不正确」、`register-username-error`「用户名需为 3–24 位小写字母、数字或下划线」、`register-password-error`「密码至少 8 位」，均带 `role="alert"` 且 `aria-invalid=true` | PASS：表单错误容器与控件结构一致，样式未溢出 |
| 登录失败保留账号输入 | PASS：提交 `verify_nobody` 后返回 `role="alert"`「账号或密码错误」，`#login-account` 值仍为 `verify_nobody`，按钮恢复可用 | 同组件布局与 1280 一致 |
| 按钮与输入框热区 ≥ 44px | PASS：登录/注册输入框与提交按钮高度均为 44px；头部导航项、登录/注册、昵称、退出登录均为 44px | PASS：输入框、提交按钮、菜单按钮、移动端菜单导航项与退出登录均为 44px；输入框宽 294px |
| 键盘 Tab 可见 `focus-ring` | PASS：所有交互控件携带 `focus-ring` 类，`globals.css` 定义 `focus-visible` 2px 环；通过 CDP `CSS.forcePseudoState` 强制 `:focus-visible` 后测得 `box-shadow: rgb(246,248,252) 0 0 0 2px, rgb(59,91,219) 0 0 0 4px`、`outline-style: solid`。说明：内置浏览器面板窗口 `document.hasFocus()` 为 false，无法用真实 Tab 键驱动焦点环，故以强制 `:focus-visible` 伪类加样式规则核验，未伪造键盘结果 | 同左（同一套全局样式与控件类） |
| `SiteHeader` 匿名状态 | PASS：显示 `/login`（登录）与 `/register`（注册），并保留 7 个既有导航项 | PASS：展开移动端菜单后显示 7 个既有导航项 + 登录、注册，均 44px，`aria-expanded` 由 false 变 true |
| `SiteHeader` 登录状态 | PASS：注册后跳转 `/`，头部显示昵称「验证用户」链接 `/members/verify_member_01` 与「退出登录」 | PASS：展开移动端菜单后同样显示昵称链接与「退出登录」；点击「退出登录」后回到匿名态（退出登录文案消失） |
| `/members/[username]` 内容 | PASS：标题与 `h1` 为「验证用户」，展示 `@verify_member_01`、`Lv.` + 「新成员」徽章、「加入日期：2026-12-27」、确定性 `CoverArt` 内联 SVG（`role="img"`、`aria-label="验证用户 的确定性头像标识"`） | PASS：同样展示昵称、`@username`、徽章、注册日期与内联 SVG，页面宽度 375 无溢出 |
| 未知用户 | PASS：`/members/no_such_user_xyz` 返回 `404` | 同路由行为由服务端一致返回 |
| 外链图片 | PASS：上述页面 DOM 中 `<img>` 数量均为 0，`BrowserNetwork` 记录的全部请求均指向 `http://localhost:3210`，无外链图片请求；`app/` 与 `components/` 源码中无 `<img>`、`next/image`，唯一外链为 `app/layout.tsx` 中 `SITE_URL=https://totalk.ai` 的元数据 | PASS：375 视口下同样 `<img>` 为 0、无外链图片请求 |

## 3. 权限隔离与数据安全复核

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 持 `totalk_community` Cookie 访问 `/admin` | PASS | `GET /admin` 返回 `307 Temporary Redirect`，`location: /admin/login`；跟随重定向最终 `200` 落在 `/admin/login` |
| 仅持 `totalk_admin` Cookie | PASS | `GET /admin` 返回 `200`（管理员可进入）；`GET /` 页面仍显示「登录 / 注册」且不含昵称、不含「退出登录」、不含 `/members/` 链接，不产生社区登录态 |
| 持 `totalk_community` Cookie 访问站点 | PASS | `GET /` 显示昵称「验证用户」、「退出登录」与 `/members/verify_member_01`，不显示「登录」与 `/register` |
| 匿名访客 | PASS | `GET /` 显示 `/login`、`/register`；`/wiki`、`/compare`、`/methodology` 均返回 `200`，可只读浏览已发布内容 |
| 成员页敏感信息 | PASS | `/members/verify_member_01` 的 HTML 与 `RSC: 1` 载荷（12991 字节）中 `verify_member_01@example.test`、`password_hash`、`token_hash`、`scrypt$` 计数均为 0；页面正文亦无邮箱 |
| 受保护文件无改动 | PASS | `git diff --stat HEAD -- lib/admin-session.ts lib/queries.ts app/admin scripts/seed-content.ts scripts/seed-data.ts package.json package-lock.json` 输出为空；`publishedOnly()`、管理后台、种子脚本与依赖清单均未修改 |
| 临时数据清理 | PASS | 复核用临时库目录已删除，`data/totalkai.db` 修改时间保持 2026-12-13，未被测试账号污染 |

## 4. 上线前数据库备份

上线前执行 `bash scripts/backup-db.sh` 备份 `data/totalkai.db`（WAL 模式下脚本通过 `sqlite3 .backup` 固化副本，并清理 7 天前备份）。本次验证未执行该备份脚本、未覆盖或删除现有数据库。

## 5. 测试覆盖摘要

- 基线：55 个测试文件、273 项测试全部通过。
- 本次新增：`tests/lib/community-verification.test.ts`（1 项测试），校验本报告包含四条全量命令、`1280×800`、`375×812`、`PASS`、`totalk_admin`、`totalk_community` 等标记且不含未完成占位词；先 RED（ENOENT）后 GREEN（1 passed）。
- Task 1–9 新增的社区相关测试（密码、校验、会话、徽章、隔离、页面与布局回归）全部在 `npm test` 中通过。
