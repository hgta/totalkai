## Why

线上 `/wiki` 显示“共 0 条词条”，首页核心概念卡片链接到 `/wiki/concept-*` 全部 404。根因是发布流程只部署代码、启动时只跑迁移，从未对生产库执行 `db:seed`，导致概念卡片（静态常量）有内容但数据库无对应词条。

## What Changes

- 将 `scripts/seed-content.ts` 的写入逻辑导出为可复用函数，保持 `npm run db:seed` 行为不变。
- 应用启动时在数据库迁移完成后调用同一函数，幂等补齐种子内容。
- 重复启动不会重复写入；已有 slug 被跳过，用户在 `/admin` 的发布内容不被覆盖。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无。仅改变部署/启动时的初始化行为，不变更产品需求或 spec 验收场景。

## Impact

- `scripts/seed-content.ts`：导出 `runSeed(db)`，仅在直接执行入口调用。
- `instrumentation.ts`：迁移后调用 `runSeed`，记录补齐数量。
- 生产库仍需一次性单独补齐；本次改动保证后续部署自动补齐。
