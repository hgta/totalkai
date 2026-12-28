'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteTopicAction } from '@/app/(community)/interaction-actions'

export function TopicOwnerActions({ topicId }: { topicId: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleDelete() {
    if (typeof window !== 'undefined' && !window.confirm('确定删除这条话题吗？删除后不再公开展示。')) {
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await deleteTopicAction({ topicId })
      if (!result.ok) {
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      router.push('/community')
      router.refresh()
    })
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={handleDelete}
        className="inline-flex min-h-11 items-center rounded-card border border-brand-coral/40 bg-surface-card px-4 text-body-sm font-medium text-brand-coral hover:bg-surface-subtle focus-ring disabled:opacity-60"
      >
        {pending ? '删除中…' : '删除话题'}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
