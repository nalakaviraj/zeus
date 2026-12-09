import Link from 'next/link'
import { getOwnAccess } from '@/lib/identity'
import { currentAdminActor } from '@/lib/identity/request'
import { signOutAction } from './actions'

const links = [
  ['Pages', '/admin/pages'],
  ['Review', '/admin/review'],
  ['Layouts', '/admin/layouts'],
  ['Navigation', '/admin/navigation'],
  ['Media', '/admin/media'],
  ['Settings', '/admin/settings'],
]

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const actor = await currentAdminActor()
  if (!actor) return children
  const access = await getOwnAccess(actor.userId)
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="brand" href="/admin">
          Zeus
        </Link>
        <nav aria-label="Admin menu">
          {links.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          {access.role === 'owner' && (
            <Link href="/admin/users">Users and keys</Link>
          )}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/admin/change-password">Change password</Link>
          <form action={signOutAction}>
            <button type="submit" className="secondary">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  )
}
