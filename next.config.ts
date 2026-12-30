import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  // 原生 SQLite 扩展由 Node 直接加载，避免 dev 模式 webpack 打包时解析 fs 失败
  serverExternalPackages: ['better-sqlite3'],
  // standalone 产物需包含迁移文件，启动期 instrumentation 会执行迁移
  outputFileTracingIncludes: {
    '/**': ['./drizzle/**/*'],
  },
}

export default nextConfig
