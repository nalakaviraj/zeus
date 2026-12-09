import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getOwnAccess, listManagedSessions } from '@/lib/identity'
import { currentAdminActor } from '@/lib/identity/request'
import { revokeSessionAction } from '../../actions'

export default async function SessionsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const actor = await currentAdminActor()
  if (!actor) redirect('/admin/login')
  const access = await getOwnAccess(actor.userId)
  if (access.must_change_password) redirect('/admin/change-password')
  if (access.role !== 'owner') redirect('/admin')
  const userId = (await params).id
  const sessions = await listManagedSessions(actor, userId)
  return (
    <main>
      <Link href="/admin/users">← Users and keys</Link>
      <h1>Sessions</h1>
      <p>Revoking a session signs that browser out on its next request.</p>
      {sessions.length === 0 ? (
        <p>No active sessions.</p>
      ) : (
        <ul>
          {sessions.map((session) => (
            <li key={session.id}>
              Created {new Date(session.createdAt).toLocaleString('en-GB')};
              expires {new Date(session.expiresAt).toLocaleString('en-GB')}
              <form action={revokeSessionAction}>
                <input type="hidden" name="userId" value={userId} />
                <input type="hidden" name="sessionId" value={session.id} />
                <button className="secondary">Revoke session</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
