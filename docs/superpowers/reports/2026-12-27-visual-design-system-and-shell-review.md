# visual-design-system-and-shell 代码审查与验证记录

- Change: `visual-design-system-and-shell`
- 分支: `feature/20261227/visual-design-system-and-shell`
- Git 范围: `51d581f..5caf2bd`（23 提交）
- 审查模式: `standard`（一次最终轻量审查 + 一轮集中修复 + 一次复查）

## 验证结果

- `npm test`：28 个测试文件 / 158 项测试全绿
- `npm run typecheck`、`npm run lint`、`npm run build`：全绿
- 视觉回归（1280×800 与 375×812，7 页）：无横向溢出、无外链图片请求、吸顶导航与当前路由高亮正确、移动端 7 项菜单可用、数据概览带 9/32/4 与数据库 `published=32` 一致；空库临时副本复核显示 9/0/4 与图形空态，无硬编码 32
- 截图证据：`.superpowers/sdd/visual-home-1280.png`、`.superpowers/sdd/visual-home-375.png`（仅作验证证据，不入库）

## 审查发现与处理

### 最终审查（51d581f..5753148）
- Critical：0
- Important 1：首页数据概览带 `text-brand-amber` (#9A4608) 在 `bg-brand-ink` (#0B1B33) 上 2.67:1，未达大字 AA 3:1 → 已修复
- Important 2：`EditorialCard` 标题链接、概念链接、`/about` 方法论链接热区 < 44px（`/reviews` 相对基线回归）→ 已修复
- Minor 3 项：`not-found` 的 `text-white`、未分层 focus 规则造成双焦点环、`/reviews` 丢失 `<time>` 语义 → 已修复
- Minor 2 项：源码字符串/工具类守护测试（保留）、`CoverArt` `gradientId` 同 seed+tone 重复风险（当前页面无此场景）→ 接受不改

### 集中修复（5caf2bd）与复查结论
- 新增 `brand.indigoLight #91A7FF`、`brand.tealLight #66D9E8`，stats 改用 indigoLight/tealLight/coralLight，对 `brand.ink` 对比度 7.53 / 10.38 / 9.05:1；`tests/lib/design-tokens.test.ts` 增强深底与 stats 守护
- 卡片与概念链接采用 `relative` + `after:absolute after:inset-0` 拉伸热区，`/about` 链接 `min-h-11`；`globals.css` focus 规则移入 `@layer base`；`/reviews` 恢复 `<time dateTime>`
- 复查结论：Critical 0 / Important 0 / Minor 3（均不阻塞）

### 接受不改的 Minor（含理由与影响范围）
1. `app/reviews/page.tsx:48` `new Date(a.publishedAt).toISOString()` 未做 NaN/范围校验：`published_at` 由发布流程写入 `Date.now()`（integer 毫秒时间戳），异常值现实风险低；影响范围仅限异常脏数据下的该页渲染。
2. 整卡链接 `::after` 覆盖层中，`.focus-ring` 仅环绕内联标题且会阻止卡片摘要/元数据文本选中：为整卡 ≥44px 热区的常见取舍，点击与键盘可达均正常，影响范围仅限视觉焦点环形状与卡片文本选中体验。
3. `tests/lib/design-tokens.test.ts` 未做源码级全局禁止 `*Light` 用于浅底：全仓 Grep 审计确认 `*Light` 仅 5 处且全部位于深底，浅底正文守护覆盖其余全部前景色；后续任务需沿用审计习惯。

## 非本次引入的已知问题（仅记录，未改动）

- `npm run dev`（默认 webpack 模式）下 `/` 返回 500：`instrumentation.ts` 在 base 提交即存在，其动态导入 `lib/db/client` 在 dev edge bundle 触发 `better-sqlite3 → bindings.js → Can't resolve 'fs'`；`npm run dev -- --turbopack` 与 `npm run build` 正常。
- 仓库无 `.env.local` 与 `favicon.ico`，本地直接启动需注入环境变量；控制台有 `/favicon.ico` 404。
