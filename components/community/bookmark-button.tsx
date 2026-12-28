'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleBookmarkAction } from '@/app/(community)/interaction-actions'

export function BookmarkButton({
  contentId,
  initialActive,
  authenticated,
}: {
  contentId: string
  initialActive: boolean
  authenticated: boolean
}) {
  const [active, setActive] = useState(initialActive)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function toggle() {
    const previous = active
    setError(null)
    setActive(!active)
    startTransition(async () => {
      const result = await toggleBookmarkAction({ contentId })
      if (!result.ok) {
        setActive(previous)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setActive(result.active)
      }
    })
  }

  if (!authenticated) {
    return (
      <Link href="/login" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
        登录后收藏
      </Link>
    )
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={active}
        disabled={pending}
        onClick={toggle}
        className={`inline-flex min-h-11 items-center rounded-card border px-4 text-body-sm font-medium focus-ring disabled:opacity-60 ${
          active
            ? 'border-brand-coral bg-brand-coral/10 text-brand-coral'
            : 'border-surface-border bg-surface-card text-ink-primary hover:bg-surface-subtle'
        }`}
      >
        {active ? '已收藏' : '收藏'}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
