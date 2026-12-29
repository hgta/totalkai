'use client'

import { useActionState } from 'react'
import { createTopicAction } from '@/app/(community)/interaction-actions'
import { INITIAL_INTERACTION_STATE } from '@/app/(community)/interaction-state'
import { EVALUATION_DIMENSIONS } from '@/lib/evaluation-dimensions'

const FIELD_CLASS =
  'mt-1 w-full rounded-card border border-surface-border bg-surface-card px-3 py-2 text-body-sm text-ink-primary focus-ring'

export function TopicForm() {
  const [state, formAction, pending] = useActionState(createTopicAction, INITIAL_INTERACTION_STATE)

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-card border border-surface-border bg-surface-card p-5 shadow-card"
    >
      <fieldset>
        <legend className="text-body-sm font-medium text-ink-primary">类型</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="inline-flex min-h-11 items-center gap-2 text-body-sm text-ink-primary">
            <input type="radio" name="kind" value="topic" defaultChecked={state.values?.kind !== 'question'} />
            话题
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 text-body-sm text-ink-primary">
            <input type="radio" name="kind" value="question" defaultChecked={state.values?.kind === 'question'} />
            提问
          </label>
        </div>
        {state.fieldErrors?.kind ? (
          <p role="alert" className="text-body-sm text-brand-coral">{state.fieldErrors.kind}</p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="topic-title" className="block text-body-sm font-medium text-ink-primary">标题</label>
        <input
          id="topic-title"
          name="title"
          type="text"
          maxLength={80}
          required
          defaultValue={state.values?.title ?? ''}
          placeholder="用一句话说清你想讨论的话题（最多 80 字）"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.title ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.title}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-dimension" className="block text-body-sm font-medium text-ink-primary">
          关联评测维度（可选）
        </label>
        <select
          id="topic-dimension"
          name="dimensionId"
          defaultValue={state.values?.dimensionId ?? ''}
          className={FIELD_CLASS}
        >
          <option value="">不关联维度</option>
          {EVALUATION_DIMENSIONS.map((dimension) => (
            <option key={dimension.id} value={dimension.id}>{dimension.name}</option>
          ))}
        </select>
        {state.fieldErrors?.dimensionId ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.dimensionId}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-related-content" className="block text-body-sm font-medium text-ink-primary">
          关联已发布内容 ID（可选）
        </label>
        <input
          id="topic-related-content"
          name="relatedContentId"
          type="text"
          maxLength={128}
          defaultValue={state.values?.relatedContentId ?? ''}
          placeholder="填写已发布词条/助手/评测文章的内容 ID"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.relatedContentId ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.relatedContentId}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="topic-body" className="block text-body-sm font-medium text-ink-primary">正文</label>
        <textarea
          id="topic-body"
          name="body"
          rows={8}
          maxLength={2000}
          required
          defaultValue={state.values?.body ?? ''}
          placeholder="展开你的观点或问题（最多 2000 字）"
          className={FIELD_CLASS}
        />
        {state.fieldErrors?.body ? (
          <p role="alert" className="mt-1 text-body-sm text-brand-coral">{state.fieldErrors.body}</p>
        ) : null}
      </div>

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
        {pending ? '提交中…' : '提交审核'}
      </button>
    </form>
  )
}
