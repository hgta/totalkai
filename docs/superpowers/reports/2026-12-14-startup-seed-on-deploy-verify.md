# startup-seed-on-deploy 验证报告

日期：2026-12-14
模式：light（3 tasks、0 delta spec、改动 4 个文件）
Change：`openspec/changes/startup-seed-on-deploy`

## 轻量验证 6 项

| 项 | 结果 | 证据 |
|---|---|---|
| 1. tasks.md 全部 `[x]` | PASS | 3/3 已勾选 |
| 2. 改动与 tasks 一致 | PASS | `instrumentation.ts`、`scripts/seed-content.ts`、`tests/scripts/seed-content.test.ts` 与 change 产物，均对应任务 1-3 |
| 3. 构建通过 | PASS | `npm run build` exit 0；build guard 内 `npm run build` 再次通过 |
| 4. 相关测试通过 | PASS | `npm test` 20 文件 / 125 例全绿；新增 `runSeed` 回归测试 RED→GREEN 已验证 |
| 5. 无安全问题 | PASS | 无新增密钥/凭据；测试中的 ADMIN_PASSWORD/SESSION_SECRET 为临时占位值，不进入生产配置 |
| 6. 代码审查策略 | PASS（跳过） | `review_mode: off`，按 hotfix 默认跳过自动 code review；不跳过构建、测试与异常调试 |

## 根因消除实证

- 旧的无守卫顶层 `main()` 已移除；`scripts/seed-content.ts` 仅在直接执行时写库。
- `instrumentation.ts` 在迁移后调用同一个 `runSeed(db)`，日志为 `[seed] 启动补齐 41 条内容`。
- 空 SQLite 启动 standalone：
  - `/api/health` = 200
  - `/wiki` = 200
  - `/wiki/concept-benchmark-composition` = 200（此前线上为 404）
  - 库中 `content_items`：published 32 / draft 9；`concept-%` = 14
- 直接执行 `npm run db:seed` 仍幂等：`新建 0 条，跳过（已存在）41 条`。

## 结论

验证通过，可进入分支处理与归档。线上生产库的一次性补齐仍需单独执行已准备的 seed 命令；本次修复保证之后每次部署自动幂等补齐。
