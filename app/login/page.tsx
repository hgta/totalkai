import { INITIAL_COMMUNITY_FORM_STATE, loginAction } from '@/app/(community)/actions'
import { LoginForm } from './login-form'

export default function LoginPage() {
  return <LoginForm action={loginAction} initialState={INITIAL_COMMUNITY_FORM_STATE} />
}
