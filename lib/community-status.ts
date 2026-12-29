import type { CommunityContentStatus } from './db/schema'

export const COMMUNITY_MODERATION_ACTIONS = ['approve', 'hide', 'restore'] as const
export type CommunityModerationAction = (typeof COMMUNITY_MODERATION_ACTIONS)[number]

const MODERATION_TRANSITIONS: Record<CommunityContentStatus, readonly CommunityContentStatus[]> = {
  'in-review': ['published', 'hidden'],
  published: ['hidden'],
  hidden: ['published'],
  deleted: [],
}

const NEXT_STATUS: Record<CommunityContentStatus, Partial<Record<CommunityModerationAction, CommunityContentStatus>>> = {
  'in-review': { approve: 'published', hide: 'hidden' },
  published: { hide: 'hidden' },
  hidden: { restore: 'published' },
  deleted: {},
}

export function isPublicCommunityStatus(status: CommunityContentStatus): boolean {
  return status === 'published'
}

export function canModerate(from: CommunityContentStatus, to: CommunityContentStatus): boolean {
  return MODERATION_TRANSITIONS[from]?.includes(to) ?? false
}

export function nextModerationStatus(
  from: CommunityContentStatus,
  action: CommunityModerationAction,
): CommunityContentStatus | null {
  const next = NEXT_STATUS[from]?.[action]
  return next && canModerate(from, next) ? next : null
}

export function canAuthorDeleteCommunityContent(status: CommunityContentStatus): boolean {
  return status === 'published' || status === 'in-review'
}
