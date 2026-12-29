import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FollowButton } from '@/components/community/follow-button'
import { ShareCard } from '@/components/community/share-card'
import { TopicOwnerActions } from '@/components/community/topic-owner-actions'
import { getCurrentUser } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import {
  countTopicFollowers,
  getPublishedTopic,
  getTopicForAuthor,
  isFollowing,
} from '@/lib/community-queries'
import type { CommunityTopicView } from '@/lib/community-queries'
import { canAuthorDeleteCommunityContent } from '@/lib/community-status'
import { getDb } from '@/lib/db/client'
import type { CommunityTopicKind } from '@/lib/db/schema'
import { DIMENSION_BY_ID } from '@/lib/evaluation-dimensions'
import { getEnv } from '@/lib/env'

export const dynamic = 'force-dynamic'

const TOPIC_KIND_LABEL: Record<CommunityTopicKind, string> = {
  topic: '话题',
  question: '提问',
}

async function resolveTopic(id: string): Promise<{ topic: CommunityTopicView | null; userId: string | null }> {
  const db = getDb()
  const user = await getCurrentUser()
  const published = await getPublishedTopic(db, id)
  if (published) {
    return { topic: published, userId: user?.id ?? null }
  }
  if (!user) {
    return { topic: null, userId: null }
  }
  const own = await getTopicForAuthor(db, id, user.id)
  return { topic: own, userId: user.id }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  let title = '社区话题'
  try {
    const topic = await getPublishedTopic(getDb(), id)
    if (topic) {
      title = topic.title
    }
  } catch {
    // 数据库不可用时退回默认标题
  }
  return { title }
}

export default async function CommunityTopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { topic, userId } = await resolveTopic(id)
  if (!topic) {
    notFound()
  }
  const db = getDb()
  const isOwn = userId !== null && userId === topic.author.id
  const canDelete = isOwn && canAuthorDeleteCommunityContent(topic.status)
  const followerCount = topic.status === 'published' ? await countTopicFollowers(db, topic.id) : 0
  const following = (userId && topic.status === 'published')
    ? await isFollowing(db, userId, 'topic', topic.id)
    : false
  const siteUrl = getEnv().SITE_URL.replace(/\/+$/, '')
  const url = `${siteUrl}/community/${topic.id}`
  const summary = topic.body.length > 80 ? `${topic.body.slice(0, 80)}…` : topic.body

  return (
    <article className="space-y-6">
      <Link
        href="/community"
        className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
      >
        ← 返回社区
      </Link>
      <header>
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
        <h1 className="mt-3 text-display font-semibold text-ink-primary">{topic.title}</h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          作者：
          <Link href={`/members/${topic.author.username}`} className="hover:text-brand-indigo focus-ring">
            {topic.author.nickname}
          </Link>
        </p>
      </header>

      {topic.status === 'in-review' ? (
        <div
          role="status"
          className="rounded-card border border-brand-amber/40 bg-brand-amber/10 p-4 text-body-sm text-ink-primary"
        >
          该话题正在审核中，仅本人可见；审核通过后将公开显示在社区列表。
        </div>
      ) : null}

      <section className="rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
        <p className="whitespace-pre-line text-body-sm text-ink-primary">{topic.body}</p>
        {topic.relatedContent ? (
          <p className="mt-4 text-body-sm text-ink-secondary">
            关联内容：
            <Link href={topic.relatedContent.href} className="font-medium text-brand-indigo hover:underline focus-ring">
              {topic.relatedContent.title}
            </Link>
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {topic.status === 'published' ? (
          <FollowButton
            targetType="topic"
            targetId={topic.id}
            initialFollowing={following}
            initialCount={followerCount}
            authenticated={userId !== null}
          />
        ) : null}
        {canDelete ? <TopicOwnerActions topicId={topic.id} /> : null}
      </div>

      <ShareCard title={topic.title} summary={summary} url={url} />
    </article>
  )
}
