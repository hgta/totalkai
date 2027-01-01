import { isNull } from 'drizzle-orm'
import type { Metadata } from 'next'
import { unstable_rethrow } from 'next/navigation'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getCurrentUser, type CommunityUserView } from '@/lib/community-auth'
import { getDb } from '@/lib/db/client'
import { agentModelConnections } from '@/lib/db/schema'
import './globals.css'

const siteUrl = process.env.SITE_URL ?? 'https://totalk.ai'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'totalk.ai · 中文 AI 购物助手评测平台',
    template: '%s · totalk.ai',
  },
  description:
    'totalk.ai 聚焦中文 AI 购物助手的专业评测：评测方法论、指标解读、助手档案评分卡与横向对比。',
  openGraph: {
    type: 'website',
    siteName: 'totalk.ai',
    title: 'totalk.ai · 中文 AI 购物助手评测平台',
    description: '评测方法论、指标解读、助手档案评分卡与横向对比。',
    url: siteUrl,
  },
}

/** 只读取共享模型状态与掩码，绝不读取密钥明文或密文。 */
async function loadModelState(): Promise<{
  modelConfigured: boolean
  modelApiKeyMask: string | null
}> {
  try {
    const row = getDb().select({
      apiKeyMask: agentModelConnections.apiKeyMask,
      status: agentModelConnections.status,
    }).from(agentModelConnections)
      .where(isNull(agentModelConnections.ownerUserId))
      .get()
    return {
      modelConfigured: Boolean(row && row.status === 'active'),
      modelApiKeyMask: row?.apiKeyMask ?? null,
    }
  } catch {
    return { modelConfigured: false, modelApiKeyMask: null }
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let user: CommunityUserView | null = null
  try {
    user = await getCurrentUser()
  } catch (error) {
    // 先原样抛出 Next 控制流异常（动态渲染、redirect、notFound 等），避免被匿名降级吞掉。
    unstable_rethrow(error)
    // 仅兜底会话读取异常，避免数据库故障时所有匿名页面整体 500；其它渲染错误照常抛出。
    console.error('读取社区登录态失败，降级为匿名访问', error)
  }
  const modelState = await loadModelState()
  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col">
        <SiteHeader
          user={user}
          modelConfigured={modelState.modelConfigured}
          modelApiKeyMask={modelState.modelApiKeyMask}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  )
}
