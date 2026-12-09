import { redirect } from 'next/navigation'
import { requireAdminActor } from '@/lib/identity/request'
import { ChangePasswordForm } from './form'

export default async function ChangePasswordPage() {
  try {
    await requireAdminActor()
  } catch {
    redirect('/admin/login')
  }
  return (
    <main>
      <h1>Change password</h1>
      <p>
        Use a personal password of at least 16 characters. Changing it ends your
        current session.
      </p>
      <ChangePasswordForm />
    </main>
  )
}
