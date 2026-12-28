import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CoverArt } from '@/components/visuals/cover-art'
import { findActiveUserByUsername, getCurrentUser } from '@/lib/community-auth'
import { computeCommunityBadge, type CommunityBadgeTone } from '@/lib/community-badge'
import {
  getCommunityContributionStats,
  listBookmarksByUser,
  listFollowsByUser,
  type CommunityBookmarkView,
  type CommunityFollowView,
} from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import { contentItemHref } from '@/lib/content-href'

const BADGE_TONE_CLASS: Record<CommunityBadgeTone, string> = {
  ink: 'bg-brand-ink text-ink-inverse',
  teal: 'bg-brand-teal text-ink-inverse',
  amber: 'bg-brand-amber text-ink-inverse',
  coral: 'bg-brand-coral text-ink-inverse',
}

interface MemberPageProps {
  params: Promise<{ username: string }>
}

const REGISTER_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 按站点时区（Asia/Shanghai）输出 YYYY-MM-DD，避免东八区凌晨按 UTC 偏移到前一天。 */
function formatRegisterDate(createdAt: number): string {
  const parts = REGISTER_DATE_FORMATTER.formatToParts(new Date(createdAt))
  const valueOf = (type: 'year' | 'month' | 'day') => parts.find((part) => part.type === type)?.value ?? ''
  return `${valueOf('year')}-${valueOf('month')}-${valueOf('day')}`
}

export async function generateMetadata({ params }: MemberPageProps): Promise<Metadata> {
  const { username } = await params
  const user = await findActiveUserByUsername(username)
  return { title: user ? `${user.nickname} (@${user.username})` : '成员不存在' }
}

export default async function MemberProfilePage({ params }: MemberPageProps) {
  const { username } = await params
  const user = await findActiveUserByUsername(username)
  if (!user) {
    notFound()
  }
  const db = getDb()
  const viewer = await getCurrentUser()
  const isSelf = viewer?.id === user.id
  let stats = { commentCount: 0, topicCount: 0, total: 0 }
  let bookmarks: CommunityBookmarkView[] = []
  let follows: CommunityFollowView[] = []
  try {
    stats = await getCommunityContributionStats(db, user.id)
    if (isSelf) {
      ;[bookmarks, follows] = await Promise.all([
        listBookmarksByUser(db, user.id),
        listFollowsByUser(db, user.id),
      ])
    }
  } catch {
    // 数据库不可用时降级为空统计与空列表
  }
  const badge = computeCommunityBadge(stats.total)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
        ← 返回首页
      </Link>
      <section className="overflow-hidden rounded-panel border border-surface-border bg-surface-card shadow-card">
        <div className="h-40 sm:h-48">
          <CoverArt seed={user.avatarSeed} label={`${user.nickname} 的确定性头像标识`} />
        </div>
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-display font-semibold text-ink-primary">{user.nickname}</h1>
            <span className="text-body-sm text-ink-muted">@{user.username}</span>
            <span className={`inline-flex min-h-11 items-center rounded-pill px-4 text-xs font-semibold ${BADGE_TONE_CLASS[badge.tone]}`}>
              Lv.{badge.level} · {badge.label}
            </span>
          </div>
          <p className="mt-4 text-body-sm text-ink-secondary">{user.bio || '这位成员还没有填写简介。'}</p>
          <p className="mt-4 text-body-sm text-ink-muted">加入日期：{formatRegisterDate(user.createdAt)}</p>
          <p className="mt-4 flex flex-wrap gap-4 text-body-sm text-ink-secondary">
            <span>公开评论 {stats.commentCount}</span>
            <span>公开话题 {stats.topicCount}</span>
          </p>
        </div>
      </section>

      {isSelf ? (
        <>
          <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card">
            <h2 className="text-section font-semibold text-ink-primary">我的收藏</h2>
            {bookmarks.length === 0 ? (
              <p className="mt-3 text-body-sm text-ink-muted">还没有收藏内容。</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {bookmarks.map((item) => (
                  <li key={item.contentId}>
                    <Link
                      href={contentItemHref(item)}
                      className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-panel border border-surface-border bg-surface-card p-6 shadow-card">
            <h2 className="text-section font-semibold text-ink-primary">我的关注</h2>
            {follows.length === 0 ? (
              <p className="mt-3 text-body-sm text-ink-muted">还没有关注目标。</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {follows.map((item) => (
                  <li key={`${item.targetType}:${item.targetId}`}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
