import { INITIAL_COMMUNITY_FORM_STATE, registerAction } from '@/app/(community)/actions'
import { RegisterForm } from './register-form'

export default function RegisterPage() {
  return <RegisterForm action={registerAction} initialState={INITIAL_COMMUNITY_FORM_STATE} />
}
