'use client'

import { useState, useTransition } from 'react'
import { clearVoteAction, submitVoteAction } from '@/app/(community)/interaction-actions'

const SCORES = [1, 2, 3, 4, 5] as const

export function VoteControl({
  assistantId,
  dimId,
  initialScore,
  authenticated,
}: {
  assistantId: string
  dimId: string
  initialScore?: number | null
  authenticated: boolean
}) {
  const [score, setScore] = useState<number | null>(initialScore ?? null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!authenticated) {
    return null
  }

  function vote(nextScore: number) {
    setError(null)
    startTransition(async () => {
      const result = await submitVoteAction({ assistantId, dimId, score: nextScore })
      if (result.ok) {
        setScore(nextScore)
      } else {
        setError(result.message ?? '操作失败，请稍后再试')
      }
    })
  }

  function clear() {
    setError(null)
    startTransition(async () => {
      const result = await clearVoteAction({ assistantId, dimId })
      if (result.ok) {
        setScore(null)
      } else {
        setError(result.message ?? '操作失败，请稍后再试')
      }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="众测打分">
        {SCORES.map((value) => {
          const pressed = score === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              aria-label={`${value} 分`}
              disabled={pending}
              onClick={() => vote(value)}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border px-3 text-body-sm font-medium focus-ring disabled:opacity-60 ${
                pressed
                  ? 'border-brand-indigo bg-brand-indigo/10 text-brand-indigo'
                  : 'border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {value}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        disabled={pending || score === null}
        onClick={clear}
        className="inline-flex min-h-11 items-center rounded-pill border border-surface-border bg-surface-subtle px-3 text-body-sm font-medium text-ink-secondary hover:bg-surface-card focus-ring disabled:opacity-60"
      >
        撤销
      </button>
      {error ? <p role="alert" className="w-full text-body-sm text-brand-coral">{error}</p> : null}
    </div>
  )
}
