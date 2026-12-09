'use server'

import { revalidatePath } from 'next/cache'
import {
  createManagedUser,
  issueAgentKey,
  resetManagedPassword,
  revokeAgentKey,
  revokeManagedSession,
  updateManagedUser,
} from '@/lib/identity'
import { requireAdminActor } from '@/lib/identity/request'

export type SecretState = { message: string; secret: string }

export async function createUserAction(
  _state: SecretState,
  form: FormData,
): Promise<SecretState> {
  const actor = await requireAdminActor()
  try {
    const created = await createManagedUser(actor, {
      name: String(form.get('name') ?? ''),
      email: String(form.get('email') ?? ''),
      role: form.get('role') === 'owner' ? 'owner' : 'editor',
    })
    revalidatePath('/admin/users')
    return {
      message: `Created ${created.email}. Copy the temporary password now.`,
      secret: created.temporaryPassword,
    }
  } catch {
    return {
      message: 'Could not create user. Check the details and email address.',
      secret: '',
    }
  }
}

export async function issueKeyAction(
  _state: SecretState,
  form: FormData,
): Promise<SecretState> {
  const actor = await requireAdminActor()
  try {
    const issued = await issueAgentKey(actor, {
      userId: String(form.get('userId') ?? ''),
      name: String(form.get('name') ?? ''),
      scopes: form.getAll('scopes').map(String),
    })
    revalidatePath('/admin/users')
    return {
      message: 'Copy the agent key now. It will not be shown again.',
      secret: issued.key,
    }
  } catch {
    return {
      message: 'Could not issue key. Check the account and scopes.',
      secret: '',
    }
  }
}

export async function resetPasswordAction(
  _state: SecretState,
  form: FormData,
): Promise<SecretState> {
  const actor = await requireAdminActor()
  try {
    const secret = await resetManagedPassword(
      actor,
      String(form.get('userId') ?? ''),
    )
    revalidatePath('/admin/users')
    return {
      message:
        'Copy the temporary password now. Existing sessions and keys were revoked.',
      secret,
    }
  } catch {
    return { message: 'Could not reset password.', secret: '' }
  }
}

export async function updateUserAction(
  _state: { message: string },
  form: FormData,
): Promise<{ message: string }> {
  const actor = await requireAdminActor()
  const userId = String(form.get('userId') ?? '')
  const operation = form.get('operation')
  try {
    if (operation === 'disable' || operation === 'enable') {
      await updateManagedUser(actor, userId, {
        disabled: operation === 'disable',
      })
    } else if (operation === 'owner' || operation === 'editor') {
      await updateManagedUser(actor, userId, { role: operation })
    } else {
      return { message: 'Invalid account change.' }
    }
    revalidatePath('/admin/users')
    return { message: '' }
  } catch (error) {
    return {
      message:
        error instanceof Error &&
        error.message === 'Cannot disable the last active owner'
          ? 'The last active owner cannot be disabled or changed to editor.'
          : 'Could not change this account.',
    }
  }
}

export async function revokeKeyAction(form: FormData): Promise<void> {
  await revokeAgentKey(
    await requireAdminActor(),
    String(form.get('keyId') ?? ''),
  )
  revalidatePath('/admin/users')
}

export async function revokeSessionAction(form: FormData): Promise<void> {
  const userId = String(form.get('userId') ?? '')
  await revokeManagedSession(
    await requireAdminActor(),
    userId,
    String(form.get('sessionId') ?? ''),
  )
  revalidatePath(`/admin/users/${userId}/sessions`)
}
