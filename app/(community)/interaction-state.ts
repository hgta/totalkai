// app/(community)/interaction-state.ts
import type { CommunityFieldErrors } from '@/lib/community-validation'

export const LOGIN_REQUIRED_ERROR = '请先登录'
export const TARGET_UNAVAILABLE_ERROR = '内容不存在或不可互动'
export const RATE_LIMITED_ERROR = '操作过于频繁，请稍后再试'
export const MODERATION_REJECTED_ERROR = '内容暂不适宜发布，请修改后重试'
export const INTERACTION_GENERIC_ERROR = '操作失败，请稍后再试'

export interface InteractionFormState {
  status: 'idle' | 'error' | 'success'
  message?: string
  fieldErrors?: CommunityFieldErrors
  values?: {
    body?: string
    title?: string
    kind?: string
    dimensionId?: string
    relatedContentId?: string
    targetType?: string
    targetId?: string
    parentId?: string
  }
}

export interface InteractionToggleResult {
  ok: boolean
  message?: string
  count?: number
  active?: boolean
}

export const INITIAL_INTERACTION_STATE: InteractionFormState = { status: 'idle' }
