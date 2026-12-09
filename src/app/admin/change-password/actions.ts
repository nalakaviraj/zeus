'use server'

import { redirect } from 'next/navigation'
import { changeOwnPassword } from '@/lib/identity'
import { requireAdminActor } from '@/lib/identity/request'

export type PasswordState = { message: string; success: boolean }

export async function changePasswordAction(
  _state: PasswordState,
  form: FormData,
): Promise<PasswordState> {
  const actor = await requireAdminActor()
  const current = form.get('currentPassword')
  const next = form.get('newPassword')
  if (typeof current !== 'string' || typeof next !== 'string') {
    return { message: 'Enter both passwords.', success: false }
  }
  try {
    await changeOwnPassword(actor.userId, current, next)
  } catch (error) {
    return {
      message:
        error instanceof Error &&
        error.message === 'Current password is incorrect'
          ? 'Current password is incorrect.'
          : 'Password could not be changed. Use at least 16 characters.',
      success: false,
    }
  }
  redirect('/admin/login')
}
