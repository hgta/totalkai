import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { formatCommunityDateTime } from '@/lib/community-format'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import type { CommunityTopicView } from '@/lib/community-queries'

const TOPIC_KIND_LABEL: Record<CommunityTopicView['kind'], string> = {
  topic: '话题',
  question: '提问',
}

export function CommunityFeed({ topics }: { topics: CommunityTopicView[] }) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-display font-semibold text-ink-primary">社区热议</h2>
          <p className="mt-2 text-body-sm text-ink-secondary">
            仅展示通过审核并已发布的社区话题与提问。
          </p>
        </div>
        <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo hover:underline focus-ring">
          浏览全部话题 →
        </Link>
      </div>
      <div className="mt-6">
        {topics.length === 0 ? (
          <div className="text-center">
            <EmptyState title="社区还没有已通过审核的话题" description="发布的议题经审核后会出现在这里。" />
            <Link href="/community/new" className="mt-4 inline-flex min-h-11 items-center rounded-card bg-brand-indigo px-5 text-sm font-semibold text-ink-inverse hover:bg-brand-teal focus-ring">
              发起话题
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <li key={topic.id} className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
                <Link href={`/community/${topic.id}`} className="block focus-ring">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{TOPIC_KIND_LABEL[topic.kind]}</span>
                    {topic.dimensionId ? <span>{DIMENSION_BY_ID[topic.dimensionId]?.name ?? topic.dimensionId}</span> : null}
                    <time>{formatCommunityDateTime(topic.createdAt)}</time>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-ink-primary">{topic.title}</h3>
                  <p className="mt-2 line-clamp-2 text-body-sm text-ink-secondary">{topic.body}</p>
                  <p className="mt-3 text-xs text-ink-muted">{topic.author.nickname}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
