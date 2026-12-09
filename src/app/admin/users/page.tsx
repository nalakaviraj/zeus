import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getOwnAccess, listAgentKeys, listManagedUsers } from '@/lib/identity'
import { currentAdminActor } from '@/lib/identity/request'
import {
  CreateUserForm,
  IssueKeyForm,
  ResetPasswordForm,
  UpdateUserForm,
} from './forms'
import { revokeKeyAction } from './actions'

export default async function UsersPage() {
  const actor = await currentAdminActor()
  if (!actor) redirect('/admin/login')
  const access = await getOwnAccess(actor.userId)
  if (access.must_change_password) redirect('/admin/change-password')
  if (access.role !== 'owner') redirect('/admin')
  const [users, keys] = await Promise.all([
    listManagedUsers(actor),
    listAgentKeys(actor),
  ])
  return (
    <main>
      <h1>Users and keys</h1>
      <section className="panel">
        <h2>Create user</h2>
        <CreateUserForm />
      </section>
      <section className="panel">
        <h2>Accounts</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.user_id}>
                  <td>
                    {user.email}
                    <br />
                    <small>{user.name}</small>
                  </td>
                  <td>{user.role}</td>
                  <td>
                    {user.disabled
                      ? 'Disabled'
                      : user.must_change_password
                        ? 'Password change needed'
                        : 'Active'}
                  </td>
                  <td>
                    <div className="row-actions">
                      <UpdateUserForm
                        userId={user.user_id}
                        disabled={user.disabled}
                        role={user.role}
                      />
                      {user.user_id !== actor.userId && (
                        <ResetPasswordForm userId={user.user_id} />
                      )}
                      <Link href={`/admin/users/${user.user_id}/sessions`}>
                        Sessions
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>Issue agent key</h2>
        <IssueKeyForm users={users} />
      </section>
      <section className="panel">
        <h2>Agent keys</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Account</th>
                <th>Scopes</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={key.id}>
                  <td>{key.name}</td>
                  <td>
                    {users.find((user) => user.user_id === key.userId)?.email ??
                      key.userId}
                  </td>
                  <td>{key.scopes.join(', ')}</td>
                  <td>
                    {key.expiresAt
                      ? new Date(key.expiresAt).toLocaleDateString('en-GB')
                      : '—'}
                  </td>
                  <td>{key.enabled ? 'Enabled' : 'Revoked'}</td>
                  <td>
                    {key.enabled && (
                      <form action={revokeKeyAction}>
                        <input type="hidden" name="keyId" value={key.id} />
                        <button className="secondary">Revoke</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
