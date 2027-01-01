export interface SharedAgentFormState {
  status: 'idle' | 'success' | 'error'
  message: string
  fieldErrors?: Record<string, string>
}

export const INITIAL_SHARED_AGENT_FORM_STATE: SharedAgentFormState = {
  status: 'idle',
  message: '',
}
