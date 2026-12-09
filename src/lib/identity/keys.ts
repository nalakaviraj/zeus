import { z } from 'zod'
import { auth } from './auth'
import { writeIdentityAudit } from './audit'
import { identityPool } from './db'
import { requireOwner, type Actor } from './policy'

const scopes = [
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
] as const

export type AgentScope = (typeof scopes)[number]
const scopeSchema = z.enum(scopes)
const issueSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(3).max(100),
  scopes: z.array(scopeSchema).min(1).max(scopes.length),
  expiresIn: z
    .number()
    .int()
    .min(86400)
    .max(90 * 86400)
    .default(30 * 86400),
})

const ownerOnly = new Set<AgentScope>([
  'pages:review',
  'pages:publish',
  'layouts:review',
  'navigation:review',
  'navigation:publish',
  'posts:review',
  'posts:publish',
  'contact:read',
  'contact:delete',
  'site:manage',
  'users:manage',
  'users:grant-owner',
  'keys:manage',
])

export async function listAgentKeys(actor: Actor) {
  const client = await identityPool.connect()
  try {
    await requireOwner(client, actor, ['keys:manage'])
    const result = await client.query<{
      id: string
      name: string | null
      referenceId: string
      enabled: boolean
      expiresAt: Date | null
      createdAt: Date
      permissions: string | null
    }>(`select "id", "name", "referenceId", "enabled", "expiresAt",
      "createdAt", "permissions" from "apikey" order by "createdAt" desc`)
    return result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      userId: row.referenceId,
      enabled: row.enabled,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      scopes: parseScopes(row.permissions),
    }))
  } finally {
    client.release()
  }
}

function parseScopes(permissions: string | null): string[] {
  if (!permissions) return []
  try {
    const parsed: unknown = JSON.parse(permissions)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return []
    return Object.entries(parsed).flatMap(([resource, actions]) =>
      Array.isArray(actions)
        ? actions
            .filter((action): action is string => typeof action === 'string')
            .map((action) => `${resource}:${action}`)
        : [],
    )
  } catch {
    return []
  }
}

export async function issueAgentKey(actor: Actor, rawInput: unknown) {
  const input = issueSchema.parse(rawInput)
  const uniqueScopes = [...new Set(input.scopes)]
  const client = await identityPool.connect()
  try {
    await requireOwner(client, actor, ['keys:manage', ...uniqueScopes])
    const target = await client.query<{
      role: 'owner' | 'editor'
      disabled: boolean
      must_change_password: boolean
    }>(
      'select role, disabled, must_change_password from zeus_user_access where user_id = $1',
      [input.userId],
    )
    const access = target.rows[0]
    if (!access || access.disabled || access.must_change_password)
      throw new Error('Target account is not active')
    if (
      access.role !== 'owner' &&
      uniqueScopes.some((scope) => ownerOnly.has(scope))
    ) {
      throw new Error('Owner scope requires an owner account')
    }
    const permissions: Record<string, string[]> = {}
    for (const scope of uniqueScopes) {
      const [resource, action] = scope.split(':')
      ;(permissions[resource] ??= []).push(action)
    }
    const issued = await auth.api.createApiKey({
      body: {
        userId: input.userId,
        name: input.name,
        expiresIn: input.expiresIn,
        permissions,
      },
    })
    try {
      await client.query('begin')
      await writeIdentityAudit(
        client,
        actor,
        'key.issue',
        'apikey',
        issued.id,
        {
          targetUserId: input.userId,
          scopeCount: uniqueScopes.length,
        },
      )
      await client.query('commit')
    } catch (error) {
      await client.query('rollback')
      await identityPool.query(
        'update "apikey" set "enabled" = false where "id" = $1',
        [issued.id],
      )
      throw error
    }
    return {
      id: issued.id,
      key: issued.key,
      name: input.name,
      scopes: uniqueScopes,
      expiresAt: issued.expiresAt,
    }
  } finally {
    client.release()
  }
}

export async function revokeAgentKey(actor: Actor, id: string): Promise<void> {
  const client = await identityPool.connect()
  try {
    await client.query('begin')
    await requireOwner(client, actor, ['keys:manage'])
    const updated = await client.query(
      'update "apikey" set "enabled" = false, "updatedAt" = now() where "id" = $1 returning "id"',
      [id],
    )
    if (!updated.rowCount) throw new Error('Key not found')
    await writeIdentityAudit(client, actor, 'key.revoke', 'apikey', id)
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
