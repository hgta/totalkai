'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleFollowAction } from '@/app/(community)/interaction-actions'
import type { CommunityFollowTargetType } from '@/lib/db/schema'

export function FollowButton({
  targetType,
  targetId,
  initialFollowing,
  initialCount,
  authenticated,
}: {
  targetType: CommunityFollowTargetType
  targetId: string
  initialFollowing: boolean
  initialCount: number
  authenticated: boolean
}) {
  const [following, setFollowing] = useState(initialFollowing)
  const [count, setCount] = useState(initialCount)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!authenticated) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 text-body-sm text-ink-secondary">
        <span>关注 {count}</span>
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-brand-indigo focus-ring">
          登录后关注
        </Link>
      </div>
    )
  }

  function toggle() {
    const previousFollowing = following
    const previousCount = count
    setError(null)
    setFollowing(!following)
    setCount(Math.max(0, count + (following ? -1 : 1)))
    startTransition(async () => {
      const result = await toggleFollowAction({ targetType, targetId })
      if (!result.ok) {
        setFollowing(previousFollowing)
        setCount(previousCount)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setFollowing(result.active)
      }
      const nextCount = result.count
      if (typeof nextCount === 'number') {
        setCount(nextCount)
      }
    })
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={following}
        disabled={pending}
        onClick={toggle}
        className={`inline-flex min-h-11 items-center rounded-card border px-4 text-body-sm font-medium focus-ring disabled:opacity-60 ${
          following
            ? 'border-brand-teal bg-brand-teal/10 text-brand-teal'
            : 'border-surface-border bg-surface-card text-ink-primary hover:bg-surface-subtle'
        }`}
      >
        {following ? `已关注 ${count}` : `关注 ${count}`}
      </button>
      {error ? <p role="alert" className="text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
