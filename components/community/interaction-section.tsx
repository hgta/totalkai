import { BookmarkButton } from '@/components/community/bookmark-button'
import { CommentSection } from '@/components/community/comment-section'
import { FollowButton } from '@/components/community/follow-button'
import { ReactionBar } from '@/components/community/reaction-bar'
import { ShareCard } from '@/components/community/share-card'
import type { CommunityUserView } from '@/lib/community-auth'
import {
  countAssistantFollowers,
  getReactionSummaries,
  isBookmarked,
  isFollowing,
  listCommentThread,
  listUserReactions,
} from '@/lib/community-queries'
import type { CommunityReactionSummary } from '@/lib/community-queries'
import { getDb } from '@/lib/db/client'
import type { CommunityReactionKind, ContentType } from '@/lib/db/schema'
import { contentItemHref } from '@/lib/content-href'
import { getEnv } from '@/lib/env'

const ZERO_REACTIONS: CommunityReactionSummary = { useful: 0, agree: 0, question: 0 }

export async function InteractionSection({
  targetType,
  targetId,
  slug,
  title,
  summary,
  user,
}: {
  targetType: ContentType
  targetId: string
  slug: string
  title: string
  summary?: string | null
  user: CommunityUserView | null
}) {
  const db = getDb()
  const summaries = await getReactionSummaries(db, 'content', [targetId])
  const reactions = summaries.get(targetId) ?? ZERO_REACTIONS
  const comments = await listCommentThread(db, targetType, targetId, user?.id ?? null)
  const activeMap: Map<string, CommunityReactionKind[]> = user
    ? await listUserReactions(db, user.id, 'content', [targetId])
    : new Map<string, CommunityReactionKind[]>()
  const activeReactions: CommunityReactionKind[] = activeMap.get(targetId) ?? []
  const bookmarked = user ? await isBookmarked(db, user.id, targetId) : false
  const following = (user && targetType === 'assistant_profile')
    ? await isFollowing(db, user.id, 'assistant', targetId)
    : false
  const followers = targetType === 'assistant_profile'
    ? await countAssistantFollowers(db, targetId)
    : 0
  const siteUrl = getEnv().SITE_URL.replace(/\/+$/, '')
  const url = `${siteUrl}${contentItemHref({ type: targetType, slug })}`

  return (
    <section aria-labelledby="interaction-section-heading" className="mt-10 space-y-8">
      <div className="space-y-4 rounded-card border border-surface-border bg-surface-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="interaction-section-heading" className="text-section font-semibold text-ink-primary">
            互动
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {targetType === 'assistant_profile' ? (
              <FollowButton
                targetType="assistant"
                targetId={targetId}
                initialFollowing={following}
                initialCount={followers}
                authenticated={user !== null}
              />
            ) : null}
            <BookmarkButton
              contentId={targetId}
              initialActive={bookmarked}
              authenticated={user !== null}
            />
          </div>
        </div>
        <ReactionBar
          targetType="content"
          targetId={targetId}
          initialCounts={reactions}
          initialActive={activeReactions}
          authenticated={user !== null}
        />
      </div>

      <CommentSection targetType={targetType} targetId={targetId} user={user} comments={comments} />

      <ShareCard title={title} summary={summary} url={url} />
    </section>
  )
}
