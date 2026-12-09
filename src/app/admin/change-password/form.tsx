'use client'

import { useActionState } from 'react'
import { changePasswordAction, type PasswordState } from './actions'

const initial: PasswordState = { message: '', success: false }

export function ChangePasswordForm() {
  const [state, action, busy] = useActionState(changePasswordAction, initial)
  return (
    <form action={action} className="stack">
      <label>
        Current password
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <label>
        New password
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={16}
          required
        />
      </label>
      {state.message && (
        <p role="alert" className="error">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={busy}>
        Change password
      </button>
    </form>
  )
}
