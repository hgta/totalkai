# website-as-agent 完整验证报告

- 验证对象：`openspec/changes/website-as-agent`（Comet verify 阶段，只读审查）
- 代码基线：`main` @ `0452676`；工作区仅 `openspec/changes/website-as-agent/.comet.yaml` 有既有未提交修改（非本次验证产生）
- 依据产物：`proposal.md`、`design.md`、`tasks.md`、`specs/*/spec.md`（4 个 capability）、`docs/superpowers/specs/2027-01-01-website-as-agent-design.md`
- 执行命令：`npm run lint`、`npm run typecheck`、`npm test`、`npm run build`、`npx --no-install openspec validate website-as-agent --strict`（均通过，详见第四节）
- 分级口径：CRITICAL（违反硬性安全/功能要求或导致确定性失败）；WARNING（可复现的行为/契约偏差，存在替代路径）；SUGGESTION（体验、测试强度、文档措辞或设计简化；不确定时一律降级）

## 总览

| 维度 | 结论 |
| --- | --- |
| Completeness | **PASS**：`tasks.md` 10/10 勾选；4 个 delta spec 的 7 条 Requirement 全部有实现与测试证据，新增 8 个工具、签名匿名会话与全局预算均已落地 |
| Correctness | **PASS WITH WARNINGS**：7 条 Requirement 中 6 条完全覆盖、1 条部分覆盖；14 条 Scenario 中 11 条完全覆盖、3 条部分覆盖、0 条未覆盖；0 CRITICAL / 3 WARNING / 6 SUGGESTION |
| Coherence | **PASS WITH DIVERGENCE**：Agent-First 信息架构、确定性降级、站长一次配置全站共享、证据口径与硬边界均符合 `design.md` 与 Design Doc；delta spec 与 Design Doc 无实质矛盾；存在 3 处实现分歧/增强（见 3.3） |

---

## 一、Completeness

### 1.1 `tasks.md` 勾选统计

| 分组 | 任务 | 勾选状态 |
| --- | --- | --- |
| 1. 全站 Agent 运行时 | 1.1 工具注册表与证据卡模型；1.2 确定性/模型规划、提示词、运行时与限流；1.3 `tests/lib/site-agent/` | 3/3 `[x]` |
| 2. 站点 Agent 接口与管理配置 | 2.1 `/api/site-agent` 与 `askSiteAgentAction`；2.2 `/admin/agent` 共享模型配置；2.3 `/agent` 收敛重定向 | 3/3 `[x]` |
| 3. 全站 Agent 化页面与交互 | 3.1 首页工作台；3.2 全局抽屉与上下文注入、导航调整；3.3 首页/导航/关于页说明与测试 | 3/3 `[x]` |
| 4. 验证与交付 | 4.1 全量 lint/typecheck/test/build/OpenSpec 校验与审查；4.2 分支推送、合并 main、部署与线上复核 | 2/2 `[x]` |
| **合计** | | **10/10（100%）** |

### 1.2 4 个 delta spec 的全部 Requirement 与实现证据

| # | Capability / Spec | Requirement | 类型 | 实现证据（文件:行号） | 测试证据 |
| --- | --- | --- | --- | --- | --- |
| R1 | `site-agent-runtime` | 全站 Agent 意图规划与工具调用 | ADDED | `lib/site-agent/types.ts:4-96`（证据模型与 8 类来源标签）；`lib/site-agent/tools.ts:36-337`（8 个工具与 `executeTool`）；`lib/site-agent/planner.ts:49-109,177-223`（规则/模型规划）；`lib/site-agent/prompts.ts:1-7`；`lib/site-agent/runtime.ts:60-154`（`runSiteAgent`）；`app/api/site-agent/service.ts:87-126` | `tests/lib/site-agent/tools.test.ts:81-186`；`planner.test.ts:20-96`；`runtime.test.ts:34-132`；`tests/app/site-agent-api.test.ts:118-139` |
| R2 | `site-agent-runtime` | 匿名访问限流与写入门禁 | ADDED | `lib/site-agent/rate-limit.ts:9-96`（10/60s、5000 键、60/60s 全局预算）；`lib/site-agent/session.ts:1-76`（HMAC 签名匿名 Cookie）；`app/api/site-agent/service.ts:64-67,92-96,104-111`；`app/api/site-agent/route.ts:7-14,27-32`；`lib/site-agent/tools.ts:229-251`（`run_harness` 登录与显式意图门禁） | `tests/lib/site-agent/rate-limit.test.ts:12-68`；`tests/lib/site-agent/tools.test.ts:143-177`；`tests/app/site-agent-api.test.ts:141-225` |
| R3 | `site-agent-runtime` | 证据口径与透明说明 | ADDED | `lib/site-agent/types.ts:11-17,88-96`（`sourceLabel` 与 `preview`）；`lib/site-agent/tools.ts:92-113,115-157,183-201`；`lib/site-agent/runtime.ts:30-38,115-144`（脱敏与无证据不给数值）；`components/site-agent/evidence-card.tsx:4-31` | `tests/lib/site-agent/tools.test.ts:107-127`；`runtime.test.ts:76-106`；`tests/components/site-agent-workspace.test.tsx:28-39` |
| R4 | `site-agent-workspace` | 首页即 Agent 工作台 | ADDED | `app/page.tsx:59-76`（加载共享模型状态与内容）；`components/home/editorial-home.tsx:60-89`（首屏工作台 + 数据带）、`91-119`（能力说明）、`164-201`（评测洞察）；`components/site-agent/workspace.tsx:16-21,41-209` | `tests/components/editorial-home.test.tsx:17-48`；`tests/components/site-agent-workspace.test.tsx:9-56` |
| R5 | `site-agent-workspace` | 全局 Agent 抽屉与页面上下文 | ADDED | `components/site-header.tsx:59-74,165`；`components/site-agent/drawer.tsx:10-84`；`components/site-agent/events.ts:1-8`；`components/site-agent/ask-this-page-button.tsx:8-27`；`app/wiki/[slug]/page.tsx:74`、`app/assistants/[slug]/page.tsx:77`、`app/reviews/[slug]/page.tsx:68`；`lib/site-agent/planner.ts:16-28,82-107`；`lib/site-agent/runtime.ts:82-95` | `tests/components/site-agent-drawer.test.tsx:9-63`；`tests/lib/site-agent/planner.test.ts:34-39`；`runtime.test.ts:59-74`；`tests/app/site-agent-api.test.ts:227-244` |
| R6 | `site-agent-model-admin` | 站长一次配置全站共享模型 | ADDED | `app/admin/(protected)/agent/actions.ts:55-160`（保存/测试/删除，管理员门禁）；`app/admin/(protected)/agent/page.tsx:22-67`（掩码视图 + 历史控制台）；`app/admin/(protected)/agent/shared-model-form.tsx:23-97`（火山引擎预设/自定义端点）；`app/admin/(protected)/layout.tsx:7-16`；`lib/agent/crypto.ts:28-58`；`lib/agent/providers.ts:11-25,122-127`；`app/api/site-agent/service.ts:28-46` | `tests/app/admin-agent-page.test.tsx:104-232`；`tests/app/agent-actions.test.ts:207-229`；`tests/lib/site-agent/gates.test.ts:13-48` |
| R7 | `site-navigation` | 二级页面导航入口可用 | MODIFIED | `components/site-header.tsx:11-20,109-131,134-164`（`Agent`→`/` + 7 个二级入口 + 抽屉触发，桌面/移动一致）；`app/agent/page.tsx:8-14`（收敛重定向）；`app/admin/(protected)/agent/page.tsx:59-64`（运行历史底座） | `tests/components/site-header.test.tsx:38-85`；`tests/app/agent-page.test.tsx:21-37`；`tests/components/editorial-home.test.tsx:33` |

> 备注：`app/agent/actions.ts:1-303` 保留原 harness 底座动作，运行历史与个人连接继续由 `/admin/agent` 的 `AgentConsole` 呈现，保证「不丢历史」；无新增数据库表与运行时依赖（`tests/lib/site-agent/gates.test.ts:14-25`）。

---

## 二、Correctness

### 2.1 Requirement 级代码与测试覆盖映射

| Requirement | 代码证据 | 测试覆盖 | 结论 | 问题 |
| --- | --- | --- | --- | --- |
| R1 意图规划与工具调用 | `planner.ts:49-109,177-223`；`tools.ts:315-337`；`runtime.ts:60-154`；`service.ts:87-126` | `tools.test.ts:91-141`；`planner.test.ts:21-71`；`runtime.test.ts:41-57,108-131`；`site-agent-api.test.ts:118-139` | 完全覆盖 | W3（上下文抢占显式工具意图） |
| R2 匿名限流与写入门禁 | `rate-limit.ts:9-96`；`session.ts:14-37,63-76`；`service.ts:64-67,92-96,104-111`；`route.ts:7-14,27-32`；`tools.ts:239-251` | `rate-limit.test.ts:15-67`；`tools.test.ts:143-177`；`site-agent-api.test.ts:141-225` | 完全覆盖 | G2、G3 |
| R3 证据口径与透明说明 | `types.ts:11-17,88-96`；`tools.ts:92-157,183-201`；`runtime.ts:30-38,115-144`；`evidence-card.tsx:4-31` | `tools.test.ts:107-127`；`runtime.test.ts:76-106`；`workspace.test.tsx:28-39` | 完全覆盖 | — |
| R4 首页即 Agent 工作台 | `app/page.tsx:39-76`；`editorial-home.tsx:60-89,91-119,164-201`；`workspace.tsx:16-21,145-158` | `editorial-home.test.tsx:18-48`；`workspace.test.tsx:10-26` | 完全覆盖 | — |
| R5 全局抽屉与页面上下文 | `site-header.tsx:59-74,165`；`drawer.tsx:10-84`；`ask-this-page-button.tsx:8-27`；3 个内容详情页；`planner.ts:16-28,82-107`；`runtime.ts:82-95` | `site-agent-drawer.test.tsx:9-63`；`planner.test.ts:34-39`；`runtime.test.ts:59-74`；`site-agent-api.test.ts:227-244` | **部分覆盖** | W1、W2、W3、G5 |
| R6 站长一次配置全站共享模型 | `admin/(protected)/agent/actions.ts:55-160`；`page.tsx:22-67`；`shared-model-form.tsx:23-97`；`layout.tsx:7-16`；`service.ts:28-46` | `admin-agent-page.test.tsx:116-231`；`gates.test.ts:27-47` | 完全覆盖 | G1、G4 |
| R7 二级页面导航入口可用 | `site-header.tsx:11-20,109-164`；`app/agent/page.tsx:8-14` | `site-header.test.tsx:39-85`；`agent-page.test.tsx:21-37` | 完全覆盖（交互测试强度偏弱） | G5 |

### 2.2 Scenario 级逐条映射（14 条）

| # | Scenario | 代码证据 | 测试证据 | 覆盖 | 备注 |
| --- | --- | --- | --- | --- | --- |
| S1 | 自然语言检索与证据引用（`site-agent-runtime` R1） | `planner.ts:49-58,60-75`；`tools.ts:36-66`；`runtime.ts:100-144`；`evidence-card.tsx:9-17` | `tools.test.ts:91-105`；`runtime.test.ts:41-57`；`site-agent-api.test.ts:118-139` | FULL | 返回 `/wiki/benchmark-contamination` 与「来源：已发布评测知识库」 |
| S2 | 模型不可用时确定性降级 | `planner.ts:181-222`（未配置/超时/401/无 tool_calls 全部降级）；`runtime.ts:139-144`（标注「当前以站内确定性模式运行」） | `planner.test.ts:73-95`；`runtime.test.ts:41-57`；`site-agent-api.test.ts:227-244` | FULL | 无异常阻断 |
| S3 | 匿名高频请求被限流 | `rate-limit.ts:9-79`；`service.ts:64-67,93-96`；`route.ts:27-32`（429 + `Retry-After`）；`session.ts:63-76`；共享预算 `rate-limit.ts:81-91`、`service.ts:105-111` | `rate-limit.test.ts:48-67`；`site-agent-api.test.ts:141-152,173-212,214-225` | FULL | 第 11 次 429；签名 Cookie/伪造 IP/全局预算均有回归测试；见 G2、G3 |
| S4 | 匿名请求执行评测 | `tools.ts:239-245`（`!ctx.user` 即返回登录引导与空证据）；`service.ts:113-116` | `tools.test.ts:143-166`（无写入、无模型调用） | FULL | 显式 Harness 意图门禁 `tools.ts:246-251` 一并防误触发 |
| S5 | 无证据时不臆造评分 | `tools.ts:115-157`；`runtime.ts:142-144`；`prompts.ts:4-5` | `tools.test.ts:107-116`；`runtime.test.ts:76-106` | FULL | 无匹配助手或 `demo=true` 时明确「无已发布真实评分」 |
| S6 | 访客进入站点开始任务 | `app/page.tsx:59-76`；`editorial-home.tsx:60-89`；`workspace.tsx:107-158` | `editorial-home.test.tsx:18-34`；`workspace.test.tsx:10-26` | FULL | 首屏直接可见输入、快捷任务与运行模式 |
| S7 | 快捷任务与对话一致 | `workspace.tsx:16-21,54-95,145-158,159-206` | `workspace.test.tsx:10-26` | FULL | 芯片点击与输入走同一 `ask()`，展示步骤/证据卡/追问 |
| S8 | 在知识库详情页唤起 Agent | `app/wiki/[slug]/page.tsx:74`；`ask-this-page-button.tsx:8-27`；`drawer.tsx:17-26,80`；`planner.ts:16-28,82-107`；`runtime.ts:82-95` | `site-agent-drawer.test.tsx:14-62`；`planner.test.ts:34-39`；`runtime.test.ts:59-74`；`site-agent-api.test.ts:227-244` | **PARTIAL** | 通过「交给 Agent 解读本页」按钮可满足；但导航「唤起 Agent」固定 `{type:'navigation'}`（W1），抽屉徽标恒显示确定性模式（W2），且上下文检索可能挤出用户问题对应的工具（W3） |
| S9 | 桌面与移动端一致（抽屉） | `site-header.tsx:59-74,109-131,134-164,165`；`drawer.tsx:62-67`（`w-full max-w-lg overflow-y-auto`） | `site-header.test.tsx:39-69`；`site-agent-drawer.test.tsx:28-51` | **PARTIAL** | 两端均渲染触发按钮与抽屉、无横向溢出静态证据；缺少真实点击/移动端菜单收起与视口宽度交互测试（G5） |
| S10 | 管理员绑定火山引擎订阅 | `shared-model-form.tsx:28-31,49-75`；`admin/(protected)/agent/actions.ts:55-105`；`lib/agent/providers.ts:11-25`；`app/page.tsx:39-57` | `admin-agent-page.test.tsx:116-124,143-174`；`editorial-home.test.tsx:36-48`；`site-agent-api.test.ts:118-139` | FULL | 掩码 `****9876`；保存即 `status:'active'`（`lib/agent/queries.ts:193`）并 `revalidatePath('/')`；见 G1 |
| S11 | 密钥不下发前端 | `app/page.tsx:44-53`（仅 `apiKeyMask`/`status`）；`service.ts:120-124`（仅 `maskApiKey`）；`admin/(protected)/agent/page.tsx:28-39`（不含 `apiKeyCipher`）；`actions.ts:34-42,103,122,139`；`runtime.ts:30-38,113-123` | `gates.test.ts:27-47`；`site-agent-api.test.ts:118-139,154-171`；`admin-agent-page.test.tsx:116-124,168-169,208-231`；`workspace.test.tsx:10-26` | FULL | 明文、密文、Bearer 凭据三重脱敏，前端组件不接触密钥 |
| S12 | 非管理员无权配置 | `admin/(protected)/agent/actions.ts:44-47,59-61,108-110,147-149`；`layout.tsx:7-16`；`app/agent/actions.ts:100-103,133-139` | `admin-agent-page.test.tsx:126-155`；`agent-actions.test.ts:207-229` | FULL | 拒绝后仍可用确定性模式站点 Agent；见 G4（旧测试动作边界） |
| S13 | 桌面端导航点击 | `site-header.tsx:11-20,109-131`；`app/agent/page.tsx:8-14` | `site-header.test.tsx:39-55`；`agent-page.test.tsx:21-37` | FULL | 无 `href="/agent"`，8 个导航目标均存在，管理员/非管理员重定向正确 |
| S14 | 移动端导航一致 | `site-header.tsx:134-164`（点击链接与抽屉触发均 `setOpen(false)`） | `site-header.test.tsx:64-69`；`site-agent-drawer.test.tsx:28-51` | **PARTIAL** | 静态渲染与源码断言覆盖；无菜单展开/收起及抽屉唤起的交互测试（G5） |

**覆盖统计**：Requirement 7 条（6 FULL / 1 PARTIAL / 0 UNCOVERED）；Scenario 14 条（11 FULL / 3 PARTIAL / 0 UNCOVERED）。

### 2.3 分级问题清单

#### CRITICAL（0）

无。密钥隔离、匿名写入门禁、限流与发布门禁均通过代码与测试双重验证。

#### WARNING（3）

| ID | 问题 | 证据 | 影响与建议 |
| --- | --- | --- | --- |
| W1 | 全局导航抽屉未自动携带当前页面上下文 | `components/site-header.tsx:60` 固定 `{ type: 'navigation' }`；`components/site-agent/drawer.tsx:80` 直接使用该 context；对比 `components/site-agent/ask-this-page-button.tsx:8-17` | 在 `/wiki/[slug]` 通过导航「唤起 Agent」提问时，`planner.ts:16-28,101-107` 无法注入当前词条上下文，偏离 `site-agent-workspace` R5/S8 与 `design.md:26`「自动附带当前页 context（slug/类型/标题）」。建议由 `SiteHeader` 基于 `usePathname()` 或由页面侧注册上下文提供器，使导航触发也带页面上下文。 |
| W2 | 抽屉工作台运行模式徽标恒显示「站内确定性模式」 | `components/site-agent/drawer.tsx:80` 未传 `modelConfigured` / `modelApiKeyMask`；`components/site-agent/workspace.tsx:45-46,113-117` 默认 `false`；首页已正确传值 `components/home/editorial-home.tsx:76-79` | 共享模型生效后抽屉实际调用模型（`service.ts:104-116`），但用户看到「站内确定性模式」，与 `design.md:36` 及 `site-agent-model-admin` S10 的透明状态要求不一致。建议在根布局读取共享配置掩码并传入 `SiteAgentDrawer`。 |
| W3 | 页面上下文注入抢占用户显式工具意图 | `lib/site-agent/planner.ts:101-107` 无条件 `unshift` `search_knowledge(origin:'context', limit:3)`；`lib/site-agent/runtime.ts:100-137` 每轮仅执行 `calls.find(!seen)` 且 `evidence.length >= 3` 提前 `break` | 在 `/wiki/[slug]` 提问「对比已发布助手的九维度评分」时规划为 `[search_knowledge(context), compare_assistants, show_scores]`；若上下文检索命中 ≥3 条，循环在第一轮即退出，用户要求的对比/评分工具不执行。建议仅当问题与页面上下文相关时注入，或提前执行显式意图工具并放宽提前中断条件。 |

#### SUGGESTION（6）

| ID | 问题 | 证据 | 说明 |
| --- | --- | --- | --- |
| G1 | 管理员「测试连接 / 移除共享模型」按钮未展示动作返回信息 | `app/admin/(protected)/agent/shared-model-form.tsx:88-93` 使用 `void testSharedModelAction()` / `void deleteSharedModelAction()`，丢弃 `{ok, message}`；`tests/app/admin-agent-page.test.tsx:194-231` 仅测 Action | `revalidateShared()` 会刷新状态与掩码，但「连接正常，耗时 X ms」或失败原因不可见。建议用 `useActionState`/本地 state 呈现反馈。 |
| G2 | `askSiteAgentAction` 未下发签名匿名会话 Cookie | `app/api/site-agent/actions.ts:13-33` 只转发 headers；对比 `app/api/site-agent/route.ts:7-14` | Server Action 直接调用时仅按 IP 限流，无法复用签名 Cookie 桶；前端实际走 fetch POST，影响有限。 |
| G3 | 429 体固定 `modelConfigured: false`；全局预算与模型出站调用未精确绑定 | `app/api/site-agent/service.ts:69-85,104-111`（`model.configured` 时无条件 `checkSharedModelBudget`），`rateLimited()` 恒返回 `modelConfigured:false` | 即便规划器降级为确定性模式也消耗全局预算；429 响应的 `modelConfigured` 与真实状态不符。建议在确认将发起模型规划后再扣预算，并在 429 体中保留真实 `modelConfigured`。 |
| G4 | 旧 `testConnectionAction` 允许登录非管理员测试平台共享连接 | `app/agent/actions.ts:143-200`（`getReadableConnectionForUser` 含 `owner_user_id IS NULL`，仅禁止回写共享行状态）；`tests/app/agent-actions.test.ts:231-263` 标题声称「共享连接均不可由非所有者删除或测试」，但断言未覆盖共享连接的 `testConnectionAction` | 不泄露密钥（脱敏 `safeErrorMessage`），但会触发出站调用并消耗额度；建议补齐门禁或修正用例标题与断言。 |
| G5 | 组件测试偏静态标记与源码断言，缺少交互与移动端视口验证 | `tests/components/site-agent-drawer.test.tsx:28-51`；`tests/components/site-header.test.tsx:38-69`；`tests/components/site-agent-workspace.test.tsx:10-56` | S9/S14 的菜单收起、抽屉唤起、横向溢出未以真实 DOM 交互验证（无 jsdom/Testing Library）。建议增加交互测试提升 Scenario S9/S14 为 FULL。 |
| G6 | 设计文档中的「关闭共享模型」与「多轮规划」实现形态简化 | `design.md:46`、`docs/superpowers/specs/2027-01-01-website-as-agent-design.md:40,55` 提及「管理员可关闭共享模型」「最多 3 轮规划」；实际 `app/admin/(protected)/agent/actions.ts:146-160` 以删除连接实现关闭，`lib/site-agent/runtime.ts:100-137` 为单次规划最多 3 工具调用 | 功能效果等价（删除后确定性模式；工具上限 3），不违背 delta spec；若需保留配置仅临时停用，可后续补开关字段与多轮 replanning。 |

---

## 三、Coherence

### 3.1 与 `design.md` / Design Doc 关键决策对齐

| 关键决策 | 对齐结论 | 证据 |
| --- | --- | --- |
| Agent-First 信息架构 | **符合**（抽屉上下文自动携带存在 W1 偏差） | 首页首屏 `<SiteAgentWorkspace>`（`editorial-home.tsx:60-89`），数据概览带 `52-56,81-88` 与评测洞察 `164-201` 保留；导航主入口「Agent」指向 `/`（`site-header.tsx:11-20`）；`/agent` 收敛重定向（`app/agent/page.tsx:8-14`）；三类内容详情页「交给 Agent 解读本页」；`/about` 说明 `app/about/page.tsx:56-76` |
| 站点 Agent 运行时与确定性降级 | **符合** | `tools.ts:315-337` 8 工具齐备；`planner.ts:49-109,177-223` + `prompts.ts:1-7`；`runtime.ts:60-154` 可注入 `deps`（无网络 TDD），最多 3 工具调用/3 轮结构、上下文裁剪（`buildUserContent` 800 字 + 120 字截断），未配置/超时/401/解析失败均降级并标注「当前以站内确定性模式运行」 |
| 站长一次配置全站共享模型 | **符合** | 复用 `owner_user_id IS NULL`（`service.ts:28-46`、`admin/(protected)/agent/actions.ts:82-96`），火山引擎方舟预设 `VOLCENGINE_ARK_BASE_URL` + 自定义 OpenAI 兼容端点（`lib/agent/providers.ts:11-25,122-127`、`shared-model-form.tsx:28-31,49-75`），AES-256-GCM 加密与掩码 `lib/agent/crypto.ts:28-58`，`revalidatePath(['/admin/agent','/'])` |
| 证据口径与硬边界 | **符合** | 5 类证据来源标签 + `preview` 标记（`types.ts:4-17,88-96`）；只读查询均经 `publishedOnly()` 或社区 `status='published'`（`lib/queries.ts:16-18,125-149,179-197,243-259`；`lib/community-queries.ts:244-255`；`tools.ts:36-227`）；零新增依赖与迁移（`gates.test.ts:14-25`）；未修改 `publishedOnly()`、`lib/admin-session.ts`、`lib/community-moderation.ts`（`gates.test.ts:27-38`）；官方 `assistant_scores` 仅读不写（`tools.ts:126,lib/queries.ts:226-241`） |

### 3.2 delta spec 与 Design Doc 一致性

**无实质矛盾**。四处措辞差异均为增量收紧或等价实现：

1. Design Doc §2 / `design.md:37` 写「匿名 IP 固定窗口限流（10/60s，key 上限 5000）」，实现额外叠加 HMAC 签名匿名 Cookie 桶（`session.ts:1-76`）+ 60/60s 共享模型全局预算（`rate-limit.ts:81-91`），属于最终审查的安全加固；`site-agent-runtime` R2「按客户端 IP 限流（10 次/60 秒，键数量有上限）」在无 Cookie 时仍严格成立。
2. `design.md:25` 「`/agent` 兼容重定向到 `/` 或管理员设置」与 Design Doc §3「`/agent` 重定向到 `/`（管理员可直接访问 `/admin/agent`）」→ 实现按会话分流 `app/agent/page.tsx:8-14`，与两者兼容。
3. `design.md:46` / Design Doc §5「管理员可关闭共享模型降级为确定性模式」→ 实现为「移除共享模型」（G6）。
4. Design Doc §3「限制最多 3 轮规划与 3 个工具调用」→ 实现为单次规划 + 最多 3 工具调用（G6）。

### 3.3 Implementation Divergence（明确列出）

| 类别 | 设计预期 | 实际实现 | 判定 |
| --- | --- | --- | --- |
| 安全加固（Additive） | 匿名 IP 限流 10/60s，key 上限 5000 | 额外签名匿名 Cookie 桶（`totalk_site_agent`，HMAC-SHA256 + HttpOnly/SameSite=Lax）+ 共享模型全局预算 60/60s（`session.ts`、`rate-limit.ts:81-91`、`service.ts:64-67,105-111`） | 正面分歧，不违背 spec；与 `/about` 页「匿名访客按 IP 限流」措辞略简化（`app/about/page.tsx:64`） |
| 页面上下文注入范围 | 全局抽屉「自动携带当前页面上下文（类型、slug、标题）」 | 仅内容页 `<AskThisPageButton>` 派发带上下文事件；导航「唤起 Agent」固定 `{type:'navigation'}` | **W1**，契约级偏差 |
| 抽屉运行模式显示 | 透明返回 `modelConfigured` 与掩码 | 抽屉未透传共享模型状态，恒显示「站内确定性模式」 | **W2**，UI 契约偏差 |
| 规划与停用形态 | 1–3 轮规划；管理员可关闭共享模型 | 单次规划最多 3 工具；以删除共享连接替代关闭开关 | **G6**，功能等价的实现简化 |

### 3.4 特别核查项结论

1. **匿名 IP 限流与签名 Cookie/全局预算**：`rate-limit.ts:9-96` 实现 10/60s、5000 键惰性清理与 60/60s 全局预算；`session.ts:14-37,63-76` 实现 HMAC-SHA256 签名与 `timingSafeEqual`；`service.ts:64-67` 优先 `session:<id>` 否则 `ip:<合法IP>`；`route.ts:7-14` 下发 HttpOnly Cookie；`site-agent-api.test.ts:141-225` 覆盖第 11 次限流、伪造 IP/无效 Cookie 不能重置桶、丢弃 Cookie 仍受全局预算约束。**通过**（G2/G3 为次要语义问题）。
2. **页面上下文确定性检索**：`planner.ts:16-28,82-107` 清洗标题/slug 生成 `contextKeyword`，注入 `origin:'context'` 调用；`runtime.ts:82-95` 在确定性模式下强制用清洗后的上下文关键词覆盖整句消息；`runtime.test.ts:59-74` 与 `site-agent-api.test.ts:227-244` 验证返回本页证据且不调用模型。**通过，但存在 W1/W3 偏差**。
3. **密钥不下发**：服务端仅 `service.ts:40` 解密并传入 `runSiteAgent`；对外仅 `modelConfigured` 与 `maskApiKey`；`runtime.ts:30-38,113-123` 与 `actions.ts:34-42` 脱敏明文/密文/Bearer；`app/page.tsx:44-53` 与 `admin/(protected)/agent/page.tsx:28-39` 不查 `apiKeyCipher`；`gates.test.ts:40-47` 静态守护前端组件。**通过**。
4. **`/agent` 收敛与运行历史保留**：`app/agent/page.tsx:8-14` 管理员→`/admin/agent`、其他→`/`；`app/admin/(protected)/agent/page.tsx:40-48,59-64` 渲染 `AgentConsole` 并载入个人连接与最近 20 条 Harness 运行及明细；`agent-page.test.tsx:21-37` 与 `admin-agent-page.test.tsx:116-124` 覆盖。**通过**。
5. **首页工作台与全局抽屉导航**：`editorial-home.tsx:60-89` 首屏工作台 + 数据带 + 评测洞察，`workspace.tsx:16-21,145-206` 快捷任务/步骤/证据卡/追问；`site-header.tsx:11-20,59-74,109-164,165` 桌面与移动均提供 Agent 主入口、抽屉触发与全部二级入口。**通过（W1/W2/G5 需跟进）**。

---

## 四、验证命令与结果

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | ✔ No ESLint warnings or errors |
| `npm run typecheck` | ✔ `tsc --noEmit` 通过（0 错误） |
| `npm test` | ✔ 98 test files / 486 tests passed（含 `tests/lib/site-agent/*` 5 文件、`tests/app/site-agent-api.test.ts`、`tests/app/admin-agent-page.test.tsx`、`tests/app/agent-page.test.tsx`、`tests/components/site-agent-*.test.tsx`） |
| `npm run build` | ✔ 生产构建成功，`/`、`/agent`、`/api/site-agent`、`/admin/agent` 等路由均正常产出 |
| `npx --no-install openspec validate website-as-agent --strict` | ✔ `Change 'website-as-agent' is valid` |

验证期间未修改任何源码、测试、设计或配置；工作区 `git status --short` 保持仅 `M openspec/changes/website-as-agent/.comet.yaml`（既有修改）。

## 复验补记（W1–W3 修复后，2027-01-01）

- 针对首轮验证的 3 项 WARNING，回退 build 后由定向修复提交 `3caf3a2` 全部解决：
  - W1：`SiteHeader` 用 `usePathname()` 解析 `/wiki|assistants|reviews/<slug>`，导航抽屉自动携带页面 `{type, slug}` 上下文，桌面与移动共用。
  - W2：根布局仅透传 `apiKeyMask/status` 至 `SiteHeader → SiteAgentDrawer → SiteAgentWorkspace`，徽标与掩码随响应同步，不泄露密钥或密文。
  - W3：上下文 `search_knowledge` 排在用户显式工具之后并预留调用名额；移除 `evidence.length >= 3` 提前 break，证据上限仍为 `MAX_EVIDENCE_CARDS = 8`。
- 复验结果：`npm run lint` / `npm run typecheck` / `npm test`（98 文件 / 499 用例全绿，新增 13 项 RED→GREEN 用例）/ `npm run build` / `npx openspec validate website-as-agent --strict` 全部通过。
- 分支与部署：`feature/20270101/website-as-agent` 已推送并 fast-forward 合并 `main`（`3caf3a2`），GitHub CI 与 Deploy 均 success；线上核对首页 Agent 工作台、快捷任务、`/agent` 307→`/`、`/admin/agent` 307→`/admin/login`、`POST /api/site-agent` 200 且证据卡与签名 Cookie 正常。
- 最终结论：**PASS**（0 CRITICAL / 0 WARNING；6 项 SUGGESTION 为非阻断改进，记录于本报告）。
