'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { toggleReactionAction } from '@/app/(community)/interaction-actions'
import type { CommunityReactionSummary } from '@/lib/community-queries'
import {
  COMMUNITY_REACTION_KINDS,
  type CommunityReactionKind,
  type CommunityReactionTargetType,
} from '@/lib/db/schema'

const REACTION_LABEL: Record<CommunityReactionKind, string> = {
  useful: '有用',
  agree: '赞同',
  question: '有疑问',
}

export function ReactionBar({
  targetType,
  targetId,
  initialCounts,
  initialActive,
  authenticated,
}: {
  targetType: CommunityReactionTargetType
  targetId: string
  initialCounts: CommunityReactionSummary
  initialActive: CommunityReactionKind[]
  authenticated: boolean
}) {
  const [counts, setCounts] = useState<CommunityReactionSummary>(() => ({ ...initialCounts }))
  const [active, setActive] = useState<CommunityReactionKind[]>(() => [...initialActive])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function toggle(kind: CommunityReactionKind) {
    const wasActive = active.includes(kind)
    const previousCounts = counts
    const previousActive = active
    setError(null)
    setCounts({ ...counts, [kind]: Math.max(0, counts[kind] + (wasActive ? -1 : 1)) })
    setActive(wasActive ? active.filter((item) => item !== kind) : [...active, kind])
    startTransition(async () => {
      const result = await toggleReactionAction({ targetType, targetId, kind })
      if (!result.ok) {
        setCounts(previousCounts)
        setActive(previousActive)
        setError(result.message ?? '操作失败，请稍后再试')
        return
      }
      if (typeof result.active === 'boolean') {
        setActive((current) => {
          if (result.active) {
            return current.includes(kind) ? current : [...current, kind]
          }
          return current.filter((item) => item !== kind)
        })
      }
      const nextCount = result.count
      if (typeof nextCount === 'number') {
        setCounts((current) => ({ ...current, [kind]: nextCount }))
      }
    })
  }

  if (!authenticated) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-body-sm text-ink-secondary">
        {COMMUNITY_REACTION_KINDS.map((kind) => (
          <span key={kind} className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-subtle px-3">
            {REACTION_LABEL[kind]} {counts[kind]}
          </span>
        ))}
        <Link href="/login" className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand-indigo focus-ring">
          登录后参与互动
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {COMMUNITY_REACTION_KINDS.map((kind) => {
        const pressed = active.includes(kind)
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={pressed}
            disabled={pending}
            onClick={() => toggle(kind)}
            className={`inline-flex min-h-11 items-center gap-1 rounded-pill border px-3 text-body-sm font-medium focus-ring disabled:opacity-60 ${
              pressed
                ? 'border-brand-indigo bg-brand-indigo/10 text-brand-indigo'
                : 'border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle'
            }`}
          >
            {REACTION_LABEL[kind]} {counts[kind]}
          </button>
        )
      })}
      {error ? <p role="alert" className="w-full text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
