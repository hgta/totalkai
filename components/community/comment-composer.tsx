'use client'

import { useActionState } from 'react'
import { createCommentAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import type { ContentType } from '@/lib/db/schema'

export function CommentComposer({
  targetType,
  targetId,
  parentId = null,
  submitLabel = '发表评论',
}: {
  targetType: ContentType
  targetId: string
  parentId?: string | null
  submitLabel?: string
}) {
  const [state, formAction, pending] = useActionState(createCommentAction, INITIAL_INTERACTION_STATE)
  const bodyId = parentId ? `reply-body-${parentId}` : `comment-body-${targetId}`

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <label htmlFor={bodyId} className="block text-body-sm font-medium text-ink-primary">
        {parentId ? '回复这条评论' : '写下你的评论'}
      </label>
      <textarea
        id={bodyId}
        name="body"
        rows={parentId ? 2 : 3}
        maxLength={1000}
        defaultValue={state.values?.body ?? ''}
        placeholder={parentId ? '回复内容需审核后公开' : '评论内容需审核后公开，最多 1000 字'}
        required
        className="w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring"
      />
      {state.fieldErrors?.body ? (
        <p role="alert" className="text-body-sm text-brand-coral">{state.fieldErrors.body}</p>
      ) : null}
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? 'text-body-sm text-brand-coral' : 'text-body-sm text-brand-teal'}
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring disabled:opacity-60"
      >
        {pending ? '提交中…' : submitLabel}
      </button>
    </form>
  )
}
