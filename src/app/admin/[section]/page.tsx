import { notFound, redirect } from 'next/navigation'
import { getOwnAccess } from '@/lib/identity'
import { currentAdminActor } from '@/lib/identity/request'

const names: Record<string, string> = {
  pages: 'Pages',
  review: 'Review',
  layouts: 'Layouts',
  navigation: 'Navigation',
  media: 'Media',
  settings: 'Settings',
}

export default async function PendingSection({
  params,
}: {
  params: Promise<{ section: string }>
}) {
  const section = (await params).section
  if (!(section in names)) notFound()
  const actor = await currentAdminActor()
  if (!actor) redirect('/admin/login')
  const access = await getOwnAccess(actor.userId)
  if (access.must_change_password) redirect('/admin/change-password')
  return (
    <main>
      <h1>{names[section]}</h1>
      <p>This CMS section is scheduled for a later review stage.</p>
    </main>
  )
}
