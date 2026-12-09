import type { PoolClient } from 'pg'

export type Actor = {
  userId: string
  keyId?: string
  channel: 'admin' | 'agent'
}

export function keyHasScope(
  permissions: string | null,
  scope: string,
): boolean {
  if (!permissions) return false
  try {
    const parsed: unknown = JSON.parse(permissions)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      return false
    const [resource, action] = scope.split(':')
    const actions = (parsed as Record<string, unknown>)[resource]
    return Array.isArray(actions) && actions.includes(action)
  } catch {
    return false
  }
}

export async function requireOwner(
  client: PoolClient,
  actor: Actor,
  scopes: string[],
): Promise<void> {
  const access = await client.query<{
    role: string
    disabled: boolean
    must_change_password: boolean
  }>(
    'select role, disabled, must_change_password from zeus_user_access where user_id = $1',
    [actor.userId],
  )
  const row = access.rows[0]
  if (
    !row ||
    row.role !== 'owner' ||
    row.disabled ||
    row.must_change_password
  ) {
    throw new Error('Forbidden')
  }

  if (actor.channel === 'admin') {
    if (actor.keyId) throw new Error('Forbidden')
    return
  }
  if (!actor.keyId) throw new Error('Forbidden')

  const key = await client.query<{
    enabled: boolean
    referenceId: string
    expiresAt: Date | null
    permissions: string | null
  }>(
    'select "enabled", "referenceId", "expiresAt", "permissions" from "apikey" where "id" = $1',
    [actor.keyId],
  )
  const credential = key.rows[0]
  if (
    !credential ||
    !credential.enabled ||
    credential.referenceId !== actor.userId ||
    (credential.expiresAt !== null && credential.expiresAt <= new Date()) ||
    !scopes.every((scope) => keyHasScope(credential.permissions, scope))
  ) {
    throw new Error('Forbidden')
  }
}
