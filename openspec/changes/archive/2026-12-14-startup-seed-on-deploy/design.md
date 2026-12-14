# 启动时幂等补齐种子内容 — 修复方案

## 根因

首页概念区块由 `lib/evaluation-concepts.ts` 静态渲染，详情页 `app/wiki/[slug]/page.tsx` 却查询 `content_items`，要求存在 `status=published` 且 slug 匹配的 wiki 记录。生产库为空是因为 `.github/workflows/deploy.yml` 不执行 seed、`scripts/deploy.sh` 不执行 seed，`instrumentation.ts` 只跑迁移，且服务器 standalone 产物不含 `tsx`。

## 方案

1. `scripts/seed-content.ts` 导出 `runSeed(db: AppDb): { created: number; skipped: number }`，函数体沿用现有 `upsertBase` + 三类内容写入逻辑。
2. 文件末尾用 `import.meta.url` 与 `process.argv[1]` 比较，仅在直接执行时运行原 `main()` 并打印摘要，避免被 import 时写库。
3. `instrumentation.ts` 在 `migrate(...)` 成功后 `await import('./scripts/seed-content')`，调用 `runSeed(getDb())`，若 `created > 0` 打印补齐日志。
4. 幂等性由现有机制保证：先按固定 slug 查询，存在则跳过；写入使用 `onConflictDoNothing`。重复启动不增加记录，也不覆盖已发布/草稿内容。
5. 不新增依赖、不改 schema、不改对外 API；服务器无需 `tsx`。

## 风险与边界

- 启动多花一次 41 行的幂等检查，毫秒级；失败会影响健康检查，与迁移失败同样可被部署脚本回滚。
- 一次性生产库补齐仍需单独执行 `db:seed`，本次改动只保证之后每次部署自动补齐。
