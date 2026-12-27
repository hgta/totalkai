import type { Metadata } from 'next'
import { getDb } from '@/lib/db/client'
import { listWikiEntries } from '@/lib/queries'
import { WikiBrowser } from './wiki-browser'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '评测知识库',
  description: '按评测维度、方法、场景与术语分类的中文 AI 评测知识库。',
}

export default async function WikiPage({
  searchParams,
}: {
  searchParams: Promise<{ dimension?: string }>
}) {
  const { dimension } = await searchParams
  let entries: Awaited<ReturnType<typeof listWikiEntries>> = []
  try {
    entries = await listWikiEntries(getDb())
  } catch {
    // 数据库不可用时降级为空列表
  }

  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">评测知识库</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          按评测维度、评测方法、应用场景与指标术语组织的专业知识，聚焦电商导购、购物决策与售后客服。
        </p>
      </header>
      <WikiBrowser entries={entries} initialDimension={dimension ?? ''} />
    </div>
  )
}
