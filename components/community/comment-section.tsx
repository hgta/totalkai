import Link from 'next/link'
import { CommentComposer } from '@/components/community/comment-composer'
import { CommentItem } from '@/components/community/comment-item'
import type { CommunityUserView } from '@/lib/community-auth'
import type { CommunityCommentView } from '@/lib/community-queries'
import type { ContentType } from '@/lib/db/schema'

export function CommentSection({
  targetType,
  targetId,
  user,
  comments,
}: {
  targetType: ContentType
  targetId: string
  user: CommunityUserView | null
  comments: CommunityCommentView[]
}) {
  const total = comments.reduce((sum, item) => sum + 1 + item.replies.length, 0)

  return (
    <section aria-labelledby="comment-section-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="comment-section-heading" className="text-section font-semibold text-ink-primary">
          评论 {total}
        </h2>
        <p className="text-body-sm text-ink-muted">评论提交后需审核，审核通过后公开</p>
      </div>
      {user ? (
        <CommentComposer targetType={targetType} targetId={targetId} />
      ) : (
        <div className="rounded-card border border-surface-border bg-surface-subtle p-4 text-body-sm text-ink-secondary">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring"
          >
            登录后发表评论
          </Link>
        </div>
      )}
      {comments.length === 0 ? (
        <p className="text-body-sm text-ink-muted">还没有公开评论，来发表第一条看法。</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((item) => (
            <li key={item.id}>
              <CommentItem
                comment={item}
                targetType={targetType}
                targetId={targetId}
                currentUser={user}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
