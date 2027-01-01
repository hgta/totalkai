# website-as-agent verify WARNING 定向修复证据

- 基线：`main` @ `0452676`；源报告 `docs/superpowers/reports/2027-01-01-website-as-agent-verify.md`（0 CRITICAL / 3 WARNING）
- 方法：按 Superpowers `test-driven-development` 逐项执行 RED → GREEN；未勾选任何 OpenSpec/计划 checkbox
- 硬边界：零新增运行时依赖与数据库表；未改 `publishedOnly()`、`lib/admin-session.ts`、`lib/community-moderation.ts` 与官方 `assistant_scores`；API Key 不下发；匿名只读、限流与全局预算不变

## W1 · 全局导航抽屉未自动携带页面上下文（R5 / S8）

**RED**：`tests/components/site-header.test.tsx` 新增「SiteHeader 全局抽屉自动携带页面上下文」8 条用例，mock `next/navigation.usePathname`，直接触发 `AgentDrawerTrigger` 的 `onClick` 并捕获 `window.dispatchEvent` 的 `CustomEvent`；运行 `npx vitest run tests/components/site-header.test.tsx` → 8 failed（`expected undefined to be type of 'function'`，缺少上下文化触发器）。

**GREEN**：
- `components/site-header.tsx:60-91` 新增 `DETAIL_CONTEXT_TYPES` 与 `pageContextFromPathname()`，把 `/wiki/<slug>`、`/assistants/<slug>`、`/reviews/<slug>` 分别解析为 `{ type: 'wiki' | 'assistant_profile' | 'review_article', slug }`，其他路由保持 `{ type: 'navigation' }`。
- `components/site-header.tsx:73-91` 导出 `AgentDrawerTrigger({ pathname, onNavigate })`，点击时派发 `SITE_AGENT_OPEN_EVENT` 且 `detail.context` 来自当前 `usePathname()`；桌面端（`:157`）与移动端（`:185`）共用，移动端仍先 `setOpen(false)` 收起菜单；不改写原页面状态。
- 运行 `npx vitest run tests/components/site-header.test.tsx` → 15 passed（含 8 条新增用例，覆盖三类详情页、多余路径段、列表页、其他路由与移动端菜单收起顺序）。

## W2 · 抽屉运行模式徽标恒显示确定性模式

**RED**：`tests/components/site-agent-workspace.test.tsx` 新增「共享模型响应仅提取运行模式与掩码更新徽标」用例，`tests/components/site-agent-drawer.test.tsx` 新增「根布局读取共享模型掩码并沿 SiteHeader → SiteAgentDrawer → Workspace 透传且不接触密钥」用例；运行 `npx vitest run tests/components/site-agent-workspace.test.tsx tests/components/site-agent-drawer.test.tsx` → 2 failed（`siteAgentModelStateFromResponse is not a function`；`app/layout.tsx` 未读取掩码）。

**GREEN**：
- `components/site-agent/workspace.tsx:34-62` 新增 `siteAgentModelBadge()` 与 `siteAgentModelStateFromResponse()`，只从 `/api/site-agent`（与 `askSiteAgentAction` 同构）响应取 `modelConfigured` 与 `modelApiKeyMask`，不含完整密钥或 `v1:` 密文；组件内以 `useState` 持有 `modelState`（初始值来自 props），成功响应后 `setModelState(siteAgentModelStateFromResponse(body))`（`:98`），徽标由 `modelState` 渲染（`:135`）；429/错误响应不覆盖徽标。
- `components/site-agent/drawer.tsx:10-16,88-94` 的 `SiteAgentDrawer` 接收并透传 `modelConfigured` / `modelApiKeyMask` 给紧凑型 `SiteAgentWorkspace`。
- `components/site-header.tsx:93-100,193` 透传给 `SiteAgentDrawer`；`app/layout.tsx:30-48,61-68` 的 `loadModelState()` 仅查询 `apiKeyMask` 与 `status` 两列（`owner_user_id IS NULL`），异常降级为确定性模式，绝不查询 `apiKeyCipher`/`apiKey`。
- 运行 `npx vitest run tests/components/site-agent-workspace.test.tsx tests/components/site-agent-drawer.test.tsx tests/components/site-header.test.tsx` → 3 files / 26 tests passed。

## W3 · 页面上下文注入抢占用户显式工具意图

**RED**：`tests/lib/site-agent/planner.test.ts` 新增「页面上下文不挤掉用户显式对比与评分工具，且保留上下文检索」并收紧上下文检索首调用断言；`tests/lib/site-agent/runtime.test.ts` 新增「页面上下文与对比/评分意图共存时执行全部规划工具并保留上下文证据」与「证据达到 3 条后仍继续执行剩余规划工具，证据展示仅受 MAX_EVIDENCE_CARDS 约束」。运行 `npx vitest run tests/lib/site-agent/planner.test.ts tests/lib/site-agent/runtime.test.ts` → 4 failed（上下文 `search_knowledge` 被 `unshift` 到首位；`t2`/`t3` 因 `evidence.length >= 3` 未执行）。

**GREEN**：
- `lib/site-agent/planner.ts:77-121`：用户显式工具调用按 `INTENT_RULES` 生成；上下文 `search_knowledge(origin:'context', limit:3)` 仅在用户未显式检索知识时追加到用户工具之后，并在注入时预留 1 个名额（`MAX_TOOL_CALLS - 1`），不挤掉 `compare_assistants` / `show_scores`；无显式工具意图时仍优先以本页上下文检索打头（保持既有详情页解读行为）。
- `lib/site-agent/runtime.ts:100-133`：移除 `evidence.length >= 3` 提前 `break`，规划的所有工具均执行；证据展示上限仍由 `MAX_EVIDENCE_CARDS = 8`（`:10,116`）控制，调用数上限仍由 `MAX_TOOL_CALLS = 3` 控制。
- 运行 `npx vitest run tests/lib/site-agent/planner.test.ts tests/lib/site-agent/runtime.test.ts` → 2 files / 11 tests passed；「对比已发布助手的九维度评分」+ wiki 上下文规划并执行 `[compare_assistants, show_scores, search_knowledge]`，证据同时包含 `/compare` 与 `/wiki/contamination`。

## 门禁验证与提交

| 命令 | 结果 |
| --- | --- |
| `npx vitest run <定向测试>`（W1/W2/W3 RED → GREEN） | RED 均按预期失败，GREEN 全部通过 |
| `npm run lint` | ✔ No ESLint warnings or errors |
| `npm run typecheck` | ✔ `tsc --noEmit` 通过 |
| `npm test` | ✔ 98 test files / 499 tests passed（基线 486 + 新增 13） |
| `npm run build` | ✔ 生产构建成功，26 个路由正常产出 |
| `npx --no-install openspec validate website-as-agent --strict` | ✔ `Change 'website-as-agent' is valid` |

提交仅包含对应源码与测试文件（不含未提交的 `.comet.yaml` 与报告文档），提交信息：`fix(site-agent): 修复全局抽屉上下文、模式徽标与上下文工具抢占`。
