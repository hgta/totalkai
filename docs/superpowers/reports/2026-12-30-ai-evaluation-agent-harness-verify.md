# AI 评测 Agent 变更 · OpenSpec 验证报告

- 变更：`ai-evaluation-agent-harness`
- 基线：`d7443d4`，最终提交：`d293461`
- 结论：**PASS**，可归档

## 需求覆盖

| 能力 | 需求数 | 覆盖证据 |
|---|---|---|
| `agent-model-gateway` | 3 | `tests/lib/agent/{providers,crypto,validation,client}.test.ts`、`tests/lib/agent/queries.test.ts`、`tests/app/agent-actions.test.ts` |
| `agent-evaluation-harness` | 2 | `tests/lib/agent/harness.test.ts`、`tests/lib/agent/queries.test.ts`、`tests/app/agent-actions.test.ts` |
| `agent-console` | 2 | `tests/app/agent-page.test.tsx`、`tests/components/agent-console.test.tsx` |
| `site-navigation` (MODIFIED) | 1 | `tests/components/site-header.test.tsx` |

7/7 Requirement、14/14 Scenario 覆盖。

## 验证证据

- `npm run lint`：✔ No ESLint warnings or errors
- `npm run typecheck`：✔ 通过
- `npm test`：89 文件 / 441 用例全部通过
- `npm run build`：✔ 编译成功，`/agent` 路由生成（6.05 kB）
- `npx openspec validate ai-evaluation-agent-harness`：PASS
- `npx drizzle-kit generate`：无漂移（0004 与 schema 一致）
- 保护门禁：`tests/lib/community-protection-gates.test.ts`、`tests/components/visual-gates.test.tsx`、`tests/smoke/site-assets.test.ts` 全绿

## 已知限制

- 静态主机名白名单无法防 DNS 解析到私网或 DNS rebinding；出站请求已禁重定向并限制协议与目标 IP。
- LLM 裁判模式耗时与 token 统计仅包含被测模型调用，不含裁判调用开销。
- 外部大模型订阅与 API Key 由用户在 `/agent` 自行配置，仓库与环境变量不保存任何真实凭据。
