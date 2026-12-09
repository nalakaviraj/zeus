'use client'

import { useActionState } from 'react'
import {
  createUserAction,
  issueKeyAction,
  resetPasswordAction,
  updateUserAction,
  type SecretState,
} from './actions'

const initial: SecretState = { message: '', secret: '' }

function Result({ state }: { state: SecretState }) {
  return (
    state.message && (
      <div role="status" className={state.secret ? 'result' : 'error'}>
        <p>{state.message}</p>
        {state.secret && <code className="secret">{state.secret}</code>}
      </div>
    )
  )
}

export function CreateUserForm() {
  const [state, action, busy] = useActionState(createUserAction, initial)
  return (
    <form action={action} className="stack">
      <label>
        Name
        <input name="name" required maxLength={100} />
      </label>
      <label>
        Email
        <input name="email" type="email" required maxLength={254} />
      </label>
      <label>
        Role
        <select name="role">
          <option value="editor">Editor</option>
          <option value="owner">Owner</option>
        </select>
      </label>
      <button type="submit" disabled={busy}>
        Create user
      </button>
      <Result state={state} />
    </form>
  )
}

const choices = [
  'pages:read',
  'pages:write',
  'pages:submit',
  'pages:review',
  'pages:publish',
  'layouts:read',
  'layouts:write',
  'layouts:submit',
  'layouts:review',
  'navigation:read',
  'navigation:write',
  'navigation:submit',
  'navigation:review',
  'navigation:publish',
  'media:read',
  'media:write',
  'posts:read',
  'posts:write',
  'posts:submit',
  'posts:review',
  'posts:publish',
  'contact:read',
  'contact:delete',
  'site:manage',
  'users:manage',
  'users:grant-owner',
  'keys:manage',
]

export function IssueKeyForm({
  users,
}: {
  users: {
    user_id: string
    email: string
    disabled: boolean
    must_change_password: boolean
  }[]
}) {
  const [state, action, busy] = useActionState(issueKeyAction, initial)
  return (
    <form action={action} className="stack">
      <label>
        Account
        <select name="userId" required>
          {users
            .filter((user) => !user.disabled && !user.must_change_password)
            .map((user) => (
              <option value={user.user_id} key={user.user_id}>
                {user.email}
              </option>
            ))}
        </select>
      </label>
      <label>
        Key name
        <input name="name" required minLength={3} maxLength={100} />
      </label>
      <fieldset>
        <legend>Allowed operations</legend>
        <div className="scope-grid">
          {choices.map((scope) => (
            <label key={scope} className="checkbox">
              <input type="checkbox" name="scopes" value={scope} />
              {scope}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={busy}>
        Issue key
      </button>
      <Result state={state} />
    </form>
  )
}

export function ResetPasswordForm({ userId }: { userId: string }) {
  const [state, action, busy] = useActionState(resetPasswordAction, initial)
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" className="secondary" disabled={busy}>
        Reset password
      </button>
      <Result state={state} />
    </form>
  )
}

export function UpdateUserForm({
  userId,
  disabled,
  role,
}: {
  userId: string
  disabled: boolean
  role: 'owner' | 'editor'
}) {
  const [state, action, busy] = useActionState(updateUserAction, {
    message: '',
  })
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <button
        type="submit"
        className="secondary"
        name="operation"
        value={disabled ? 'enable' : 'disable'}
        disabled={busy}
      >
        {disabled ? 'Enable' : 'Disable'}
      </button>
      <button
        type="submit"
        className="secondary"
        name="operation"
        value={role === 'owner' ? 'editor' : 'owner'}
        disabled={busy}
      >
        {role === 'owner' ? 'Make editor' : 'Make owner'}
      </button>
      {state.message && (
        <p role="alert" className="error">
          {state.message}
        </p>
      )}
    </form>
  )
}
