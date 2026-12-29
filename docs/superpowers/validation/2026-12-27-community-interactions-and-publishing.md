# 2026-12-27 社区互动与发布全量验证记录

分支：`feature/20261227/community-interactions-and-publishing`
对应任务：Task 11（tasks.md 5.1 + 5.2）
结论：DONE（无新增生产代码修复；仅授权恢复存量用例归档路径）

## 1. RED → GREEN（任务指定两条测试）

RED（文件尚未建立）：
- 命令：`npm test -- tests/app/community-full-chain.test.tsx tests/lib/community-protection-gates.test.ts`
- 输出：`No test files found, exiting with code 1`（退出码 1）

编写测试过程中首轮运行 `npm test -- tests/app/community-full-chain.test.tsx` 观察到 6 个用例全红：
- 3 处 `A component suspended while responding to synchronous input`（`renderToStaticMarkup` 不支持嵌套异步 Server Component；测试中改用 `react-dom/server.edge` 的 `renderToReadableStream` 解析完整页面树）
- 3 处 `请先登录`（测试会话使用历史时间戳 `NOW=1_700_000_000_000` 导致会话已过期；测试辅助函数改为 `Date.now()`）
- 另有 3 处断言口径修正：访客在公开话题页看到「登录后关注」属预期引导；官方页 HTML 会随众测区块变化，仅固定官方 `ScoreCard`/对比矩阵/`assistant_scores`；`/admin` 独立页面不含 `/login` 链接。

GREEN：
- 命令：`npm test -- tests/app/community-full-chain.test.tsx tests/lib/community-protection-gates.test.ts`
- 输出：`Test Files 2 passed (2)`、`Tests 8 passed (8)`，退出码 0。
  - 期间复跑一次出现 vitest 临时缓存目录瞬时 `EPERM`（`…\Temp\...\ssr\...`），紧接着同命令复跑全绿，未再复现。

覆盖用例：
- `tests/app/community-full-chain.test.tsx`（6 例）：未登录访客只读；草稿目标拒写、隐藏/删除不进公开列表与贡献计数；众测隔离与审核流转闭环；公开页与个人主页隐私；普通用户/管理员双视角与双 Cookie 隔离；关键页面响应式热区静态检查。
- `tests/lib/community-protection-gates.test.ts`（2 例）：`lib/admin-session.ts`、`publishedOnly()`、官方 `ScoreCard`/对比矩阵/`assistant_scores` 查询、`interaction-actions.ts` 全入口 `getCurrentUser()`、`community-actions.ts` 的 `assertAdmin()` 与 `[community-audit]`、`package.json` 依赖基线、迁移仅含幂等 DDL。

## 2. 四条全量命令（实际结果）

| 命令 | 退出码 | 输出摘要 |
| --- | --- | --- |
| `npm test` | 0 | `Test Files 78 passed (78)`，`Tests 371 passed (371)`，无跳过、无失败 |
| `npm run typecheck` | 0 | `tsc --noEmit` 无报错 |
| `npm run lint` | 0 | `✔ No ESLint warnings or errors`（`next lint` 弃用提示属框架信息） |
| `npm run build` | 0 | Next.js 15.5.28 构建成功，21 条路由全部生成，无构建错误 |

四条命令一次性串联执行：`ALL_EXITS=0,0,0,0`；构建产物留在 `.next/`，未纳入提交。

## 3. 视口复核（1280×800 与 375×812）

真实浏览器复核已执行：使用 Python Playwright + Chromium 访问 `.next/standalone/server.js` 本地生产服务（PORT=3100，独立临时库 `data/viewport-check-tmp.db`，复核后已删除），检查 `document.documentElement.scrollWidth <= viewport.width` 及可见 `min-h-11` 控件高度 ≥ 44 CSS px。

两档视口各 14 个 URL，共 28 组全部 200 OK、`scrollWidth` 等于视口宽（`1280` / `375`）、可见热区不足数为 0（`FAIL_COUNT=0`）：
`/`、`/wiki/dim-requirement-clarification`、`/assistants/vp-helper`、`/reviews/vp-review`、`/community`、`/community/vp-t1`、`/members/vp_user`、`/community/new`、`/compare`、`/methodology`、`/about`、`/login`、`/register`、`/admin`。

注：首轮统计把 `display:none` 的响应式隐藏导航计入 0 高度元素，复核后仅统计可见控件；首页「社区热议」已包含在 `/` 中。

## 4. 双视角与隐私隔离复核

测试断言覆盖（`tests/app/community-full-chain.test.tsx`）：
- 未登录访客：三类详情页与话题详情均含登录引导，`/community/new` 抛 `NEXT_REDIRECT:/login`，所有写 Action 返回 `LOGIN_REQUIRED_ERROR`。
- 普通登录用户：可评论/反应/收藏/关注/发帖/众测，但不能进入 `/admin`（`NEXT_REDIRECT:/admin/login`），审核 Action 不生效。
- 管理员：`/admin` 可见「内容审核」与社区评论/话题分区，审核通过/隐藏/恢复均输出 `[community-audit]`。
- Cookie 隔离：`totalk_community` 与 `totalk_admin` 互不通用；管理员 token 在社区校验返回 null，社区 token 在后台守卫被重定向。
- 隐私：`alice@example.com`、`bob@example.com`、`scrypt$`、会话 `token_hash` 及字面量 `password_hash`/`token_hash` 均未出现在公开页与个人主页 HTML；他人访问个人主页不渲染「我的收藏」「我的关注」。
- 众测：投票前后 `assistant_scores`、`ScoreCard`/对比矩阵 HTML 不变，众测区块标注「社区众测 · 非官方评分」。

真实浏览器三视角复核（同一临时库，实际 HTTP 行为）：
- 访客：`/community/new` → `/login`，`/admin` → `/admin/login`，首页见登录引导且无邮箱泄露。
- 普通登录用户：`/community` 显示「发起话题」，`/admin` → `/admin/login`，本人 `/members/vp_user` 显示「我的收藏」且无邮箱泄露。
- 管理员：`/admin` 显示「内容审核」与「社区评论 · 待审」。
- 线上真实账号的手工验收未执行；以上为本地生产构建行为的浏览器复核与自动化测试断言。

## 5. 上线前置备份与迁移核对

- 命令：`APP_ROOT="D:/vip/AI/code/totalkai" bash scripts/backup-db.sh`
- 输出：`==> 备份数据库到 D:/vip/AI/code/totalkai/backups/db-20261228.db`、`==> 清理 7 天前的备份`、`==> 备份完成`，退出码 0。
- 备份校验：`PRAGMA integrity_check = ok`，`content_items` 41 条，8 张 `community_*` 表齐备。
- `drizzle/0003_community_interactions.sql` 与 `ensureCommunityInteractionTables` 仅含幂等 DDL，无 DML；已在 `community-protection-gates.test.ts` 中断言。

## 6. 授权修复与顾虑

- 授权修复：`tests/lib/community-isolation.test.ts` 第 103、110 行读取归档文档的路径更新为 `openspec/changes/archive/2026-12-27-community-identity-and-auth/...`，恢复基线 1 处存量失败（`ENOENT`）为绿；未修改生产代码。
- 保护边界：未改 `lib/admin-session.ts`、`publishedOnly()`、`content_items.status` 状态机、`components/content/score-card.tsx`、对比矩阵、`assistant_scores`、`package.json`、构建配置及任何计划/spec/tasks 文件。
- 口径说明：任务简报门禁文案写「package.json dependencies 仅原有五项」，实际基线为 6 项（`better-sqlite3`、`drizzle-orm`、`next`、`react`、`react-dom`、`zod`）；门禁按精确的 6 项基线集合断言，确保无任何新增运行时依赖。
- 未执行项：线上生产环境手工验收（本地生产构建 + 真实 Chromium 复核替代）；`next lint` 的框架弃用提示不影响退出码。
