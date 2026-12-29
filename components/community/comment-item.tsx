'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { deleteCommentAction, editCommentAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import { CommentComposer } from '@/components/community/comment-composer'
import { ReactionBar } from '@/components/community/reaction-bar'
import type { CommunityUserView } from '@/lib/community-auth'
import { formatCommunityDateTime } from '@/lib/community-format'
import type { CommunityCommentView } from '@/lib/community-queries'
import type { ContentType } from '@/lib/db/schema'

export function CommentItem({
  comment,
  targetType,
  targetId,
  currentUser,
}: {
  comment: CommunityCommentView
  targetType: ContentType
  targetId: string
  currentUser: CommunityUserView | null
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [replying, setReplying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, startDelete] = useTransition()
  const [editState, editFormAction, editPending] = useActionState(editCommentAction, INITIAL_INTERACTION_STATE)

  const isOwn = currentUser !== null && currentUser.id === comment.author.id
  const canManage = isOwn && (comment.status === 'in-review' || comment.status === 'published')
  const isPending = comment.pending || (isOwn && comment.status === 'in-review')
  const canReply = currentUser !== null && comment.parentId === null && comment.status === 'published'

  function handleDelete() {
    if (typeof window !== 'undefined' && !window.confirm('确定删除这条评论吗？删除后不再公开展示。')) {
      return
    }
    setError(null)
    startDelete(async () => {
      const result = await deleteCommentAction({ commentId: comment.id })
      if (!result.ok) {
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      router.refresh()
    })
  }

  return (
    <article className="rounded-card border border-surface-border bg-surface-card p-4">
      <header className="flex flex-wrap items-center gap-2 text-body-sm">
        <Link
          href={`/members/${comment.author.username}`}
          className="font-medium text-ink-primary hover:text-brand-indigo focus-ring"
        >
          {comment.author.nickname}
        </Link>
        <span className="text-ink-muted">@{comment.author.username}</span>
        <time className="text-ink-muted">{formatCommunityDateTime(comment.createdAt)}</time>
        {comment.editedAt ? <span className="text-ink-muted">已编辑</span> : null}
        {isPending ? (
          <span className="rounded-pill border border-surface-border bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            待审核
          </span>
        ) : null}
      </header>

      {editing ? (
        <form action={editFormAction} className="mt-3 space-y-2">
          <input type="hidden" name="commentId" value={comment.id} />
          <textarea
            name="body"
            rows={3}
            maxLength={1000}
            defaultValue={editState.values?.body ?? comment.body}
            required
            aria-label="编辑评论内容"
            className="w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring"
          />
          {editState.fieldErrors?.body ? (
            <p role="alert" className="text-body-sm text-brand-coral">{editState.fieldErrors.body}</p>
          ) : null}
          {editState.message ? (
            <p
              role={editState.status === 'error' ? 'alert' : 'status'}
              className={editState.status === 'error' ? 'text-body-sm text-brand-coral' : 'text-body-sm text-brand-teal'}
            >
              {editState.message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={editPending}
              className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring disabled:opacity-60"
            >
              {editPending ? '保存中…' : '保存修改'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-11 items-center rounded-card border border-surface-border bg-surface-card px-4 text-body-sm font-medium text-ink-primary hover:bg-surface-subtle focus-ring"
            >
              取消
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-2 whitespace-pre-line text-body-sm text-ink-primary">{comment.body}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ReactionBar
          targetType="comment"
          targetId={comment.id}
          initialCounts={comment.reactions}
          initialActive={comment.viewerReactions}
          authenticated={currentUser !== null}
        />
        {canReply && !replying ? (
          <button
            type="button"
            onClick={() => setReplying(true)}
            className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
          >
            回复
          </button>
        ) : null}
        {canManage && !editing ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring"
            >
              编辑
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-coral focus-ring disabled:opacity-60"
            >
              {deleting ? '删除中…' : '删除'}
            </button>
          </>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-2 text-body-sm text-brand-coral">{error}</p> : null}

      {replying && currentUser ? (
        <div className="mt-3 border-l-2 border-surface-border pl-3">
          <CommentComposer
            targetType={targetType}
            targetId={targetId}
            parentId={comment.id}
            submitLabel="发表回复"
          />
          <button
            type="button"
            onClick={() => setReplying(false)}
            className="mt-1 inline-flex min-h-11 items-center text-body-sm text-ink-muted focus-ring"
          >
            收起回复框
          </button>
        </div>
      ) : null}

      {comment.replies.length > 0 ? (
        <ul className="mt-4 space-y-3 border-l-2 border-surface-border pl-3">
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              <CommentItem
                comment={reply}
                targetType={targetType}
                targetId={targetId}
                currentUser={currentUser}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}
