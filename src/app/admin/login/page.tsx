import { redirect } from 'next/navigation'
import { currentAdminActor } from '@/lib/identity/request'
import { LoginForm } from './login-form'

export default async function LoginPage() {
  if (await currentAdminActor()) redirect('/admin')
  return (
    <main className="login-panel">
      <h1>Zeus admin</h1>
      <LoginForm />
    </main>
  )
}
