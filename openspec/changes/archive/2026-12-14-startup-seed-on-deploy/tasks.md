# Tasks

- [x] 1. 重构 `scripts/seed-content.ts`：导出 `runSeed(db)`，仅在直接执行时调用并打印摘要
- [x] 2. 修改 `instrumentation.ts`：迁移成功后调用 `runSeed(getDb())`，记录补齐全数量
- [x] 3. 验证：回归测试（空库 seed 得到 14 条已发布概念、重复执行 0 新增）+ `npm run lint` / `typecheck` / `test`（125 例）/ `build`；空库启动 standalone 后 `/api/health`、`/wiki`、`/wiki/concept-benchmark-composition` 均 200，日志显示启动补齐 41 条
