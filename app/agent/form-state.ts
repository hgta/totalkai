// app/agent/form-state.ts
/** Agent 表单类 Server Action 的统一返回结构，供客户端 useActionState 使用。 */
export interface AgentFormState {
  status: 'idle' | 'success' | 'error'
  message: string
  fieldErrors?: Record<string, string>
  result?: unknown
}

export const INITIAL_AGENT_FORM_STATE: AgentFormState = { status: 'idle', message: '' }

/** 非表单类 Server Action 的统一返回结构。 */
export interface AgentActionResult {
  ok: boolean
  message: string
}
