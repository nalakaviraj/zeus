import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getOwnAccess } from '@/lib/identity'
import { currentAdminActor } from '@/lib/identity/request'

export default async function AdminHome() {
  const actor = await currentAdminActor()
  if (!actor) redirect('/admin/login')
  const access = await getOwnAccess(actor.userId)
  if (access.must_change_password) redirect('/admin/change-password')
  return (
    <main>
      <h1>Zeus admin</h1>
      <p>Signed in as {access.role}.</p>
      <p>
        Account management is the first stage. Content screens arrive at later
        review gates.
      </p>
      {access.role === 'owner' && (
        <Link href="/admin/users">Manage users and keys</Link>
      )}
    </main>
  )
}
