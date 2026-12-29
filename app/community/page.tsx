import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { getCurrentUser } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import { listPublishedTopics } from '@/lib/community-queries'
import type { CommunityTopicView } from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import type { CommunityTopicKind } from '@/lib/db/schema'
import { DIMENSION_BY_ID, EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '社区',
  description: '社区话题与提问：围绕 AI 购物助手评测展开讨论，审核通过后公开展示。',
}

const TOPIC_KIND_LABEL: Record<CommunityTopicKind, string> = {
  topic: '话题',
  question: '提问',
}

function normalizeParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  return raw && raw.trim() !== '' ? raw.trim() : undefined
}

function filterChipClass(active: boolean): string {
  return active
    ? 'inline-flex min-h-11 items-center rounded-pill border border-brand-indigo bg-brand-indigo/10 px-3 text-body-sm font-medium text-brand-indigo focus-ring'
    : 'inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-card px-3 text-body-sm text-ink-secondary hover:bg-surface-subtle focus-ring'
}

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ dimension?: string | string[]; kind?: string | string[] }>
}) {
  const query = await searchParams
  const rawDimension = normalizeParam(query.dimension)
  const dimensionId = rawDimension && DIMENSION_BY_ID[rawDimension] ? rawDimension : undefined
  const rawKind = normalizeParam(query.kind)
  const kind: CommunityTopicKind | undefined = rawKind === 'topic' || rawKind === 'question' ? rawKind : undefined
  const user = await getCurrentUser()

  let topics: CommunityTopicView[] = []
  try {
    topics = await listPublishedTopics(getDb(), { dimensionId, kind })
  } catch {
    // 数据库不可用时降级为空列表，页面仍返回 200
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display font-semibold text-ink-primary">社区</h1>
          <p className="mt-2 text-body-sm text-ink-secondary">
            发起话题或提问，分享你对 AI 购物助手评测的观点。所有帖子经审核通过后公开。
          </p>
        </div>
        {user ? (
          <Link
            href="/community/new"
            className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
          >
            发起话题
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
          >
            登录后发帖
          </Link>
        )}
      </header>

      <section aria-label="话题筛选" className="space-y-3 rounded-card border border-surface-border bg-surface-subtle p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm font-medium text-ink-primary">类型</span>
          <Link href="/community" aria-current={!kind ? 'page' : undefined} className={filterChipClass(!kind)}>
            全部
          </Link>
          <Link href="/community?kind=topic" aria-current={kind === 'topic' ? 'page' : undefined} className={filterChipClass(kind === 'topic')}>
            话题
          </Link>
          <Link href="/community?kind=question" aria-current={kind === 'question' ? 'page' : undefined} className={filterChipClass(kind === 'question')}>
            提问
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm font-medium text-ink-primary">维度</span>
          <Link href="/community" aria-current={!dimensionId ? 'page' : undefined} className={filterChipClass(!dimensionId)}>
            全部维度
          </Link>
          {EVALUATION_DIMENSIONS.map((dimension) => (
            <Link
              key={dimension.id}
              href={`/community?dimension=${encodeURIComponent(dimension.id)}`}
              aria-current={dimensionId === dimension.id ? 'page' : undefined}
              className={filterChipClass(dimensionId === dimension.id)}
            >
              {dimension.name}
            </Link>
          ))}
        </div>
        <p className="text-xs text-ink-muted">类型与维度筛选各自独立生效；非法参数按未筛选处理。</p>
      </section>

      {topics.length === 0 ? (
        <EmptyState title="还没有公开话题" description="社区内容经审核通过后会显示在这里，欢迎发起第一个话题。" />
      ) : (
        <ul className="space-y-4">
          {topics.map((topic) => (
            <li key={topic.id} className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
              <div className="flex flex-wrap items-center gap-2 text-body-sm">
                <span className="rounded-pill bg-brand-indigo/10 px-2 py-0.5 text-xs font-semibold text-brand-indigo">
                  {TOPIC_KIND_LABEL[topic.kind]}
                </span>
                {topic.dimensionId ? (
                  <Link
                    href={`/community?dimension=${encodeURIComponent(topic.dimensionId)}`}
                    className="text-xs font-medium text-ink-secondary hover:text-brand-indigo focus-ring"
                  >
                    {DIMENSION_BY_ID[topic.dimensionId]?.name ?? topic.dimensionId}
                  </Link>
                ) : null}
                <time className="text-xs text-ink-muted">{formatCommunityDateTime(topic.createdAt)}</time>
              </div>
              <h2 className="mt-2 text-section font-semibold text-ink-primary">
                <Link href={`/community/${topic.id}`} className="hover:text-brand-indigo focus-ring">
                  {topic.title}
                </Link>
              </h2>
              <p className="mt-2 line-clamp-3 text-body-sm text-ink-secondary">{topic.body}</p>
              <p className="mt-3 text-body-sm text-ink-muted">
                作者：
                <Link href={`/members/${topic.author.username}`} className="hover:text-brand-indigo focus-ring">
                  {topic.author.nickname}
                </Link>
                {topic.relatedContent ? ` · 关联：${topic.relatedContent.title}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
