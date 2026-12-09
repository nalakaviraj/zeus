'use server'

import { redirect } from 'next/navigation'
import { auth } from '@/lib/identity'
import { headers } from 'next/headers'

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() })
  redirect('/admin/login')
}
