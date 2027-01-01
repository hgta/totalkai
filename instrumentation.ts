/**
 * 应用启动时执行数据库迁移与种子内容幂等补齐。
 * 服务器只运行 standalone 产物（不含 tsx），因此迁移与 seed 都放在启动期，
 * 复用与 `npm run db:seed` 相同的写入函数，避免部署后数据库为空。
 * 两者幂等；失败会让进程退出，从而被部署健康检查捕获并触发回滚。
 */
export async function register() {
  // Next 会为 edge runtime 一并编译 instrumentation；把 Node 专用模块放进条件分支，
  // 让 webpack 在 edge 构建中跳过 better-sqlite3 及其原生 fs 依赖。
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { getDb } = await import('./lib/db/client')
    const { migrate } = await import('drizzle-orm/better-sqlite3/migrator')

    try {
      const db = getDb()
      migrate(db, { migrationsFolder: process.env.MIGRATIONS_FOLDER ?? './drizzle' })
      const { ensureCommunityTables, ensureCommunityInteractionTables, ensureAgentHarnessTables } = await import('./lib/db/migrate')
      ensureCommunityTables(db)
      ensureCommunityInteractionTables(db)
      ensureAgentHarnessTables(db)
      const { runSeed } = await import('./scripts/seed-content')
      const { created } = runSeed(db)
      if (created > 0) console.log(`[seed] 启动补齐 ${created} 条内容`)
    } catch (error) {
      console.error('数据库初始化失败', error)
      throw error
    }
  }
}
