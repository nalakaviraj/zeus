import { randomBytes, randomUUID } from 'node:crypto'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { writeIdentityAudit } from './audit'
import { identityPool } from './db'
import { requireOwner, type Actor } from './policy'

const personSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
})

const managedUserSchema = personSchema.extend({
  role: z.enum(['owner', 'editor']),
})

type NewPerson = z.input<typeof personSchema>
type NewManagedUser = z.input<typeof managedUserSchema>

async function insertCredentialUser(
  client: PoolClient,
  person: { name: string; email: string; role: 'owner' | 'editor' },
  passwordHash: string,
  mustChangePassword: boolean,
): Promise<string> {
  const userId = randomUUID()
  const accountId = randomUUID()
  const authRole = person.role === 'owner' ? 'admin' : 'user'

  await client.query(
    `insert into "user"
      ("id", "name", "email", "emailVerified", "role", "banned")
      values ($1, $2, $3, true, $4, false)`,
    [userId, person.name, person.email, authRole],
  )
  await client.query(
    `insert into "account"
      ("id", "accountId", "providerId", "userId", "password", "updatedAt")
      values ($1, $2, 'credential', $3, $4, now())`,
    [accountId, userId, userId, passwordHash],
  )
  await client.query(
    `insert into zeus_user_access (user_id, role, must_change_password)
      values ($1, $2, $3)`,
    [userId, person.role, mustChangePassword],
  )
  return userId
}

function temporaryPassword(): string {
  return randomBytes(24).toString('base64url')
}

export async function bootstrapOwner(input: NewPerson): Promise<{
  userId: string
  email: string
  password: string
}> {
  const person = personSchema.parse(input)
  const password = temporaryPassword()
  const passwordHash = await hashPassword(password)
  const client = await identityPool.connect()

  try {
    await client.query('begin')
    await client.query('select pg_advisory_xact_lock(184760232)')
    const existing = await client.query(
      "select 1 from zeus_user_access where role = 'owner' limit 1",
    )
    if (existing.rowCount) throw new Error('An owner already exists')

    const userId = await insertCredentialUser(
      client,
      { ...person, role: 'owner' },
      passwordHash,
      true,
    )
    await writeIdentityAudit(client, null, 'owner.bootstrap', 'user', userId)
    await client.query('commit')
    return { userId, email: person.email, password }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function createManagedUser(
  actor: Actor,
  input: NewManagedUser,
): Promise<{ userId: string; email: string; temporaryPassword: string }> {
  const person = managedUserSchema.parse(input)
  const password = temporaryPassword()
  const passwordHash = await hashPassword(password)
  const client = await identityPool.connect()

  try {
    await client.query('begin')
    const scopes =
      person.role === 'owner'
        ? ['users:manage', 'users:grant-owner']
        : ['users:manage']
    await requireOwner(client, actor, scopes)
    const userId = await insertCredentialUser(
      client,
      person,
      passwordHash,
      true,
    )
    await writeIdentityAudit(client, actor, 'user.create', 'user', userId, {
      role: person.role,
    })
    await client.query('commit')
    return { userId, email: person.email, temporaryPassword: password }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function listManagedUsers(actor: Actor) {
  const client = await identityPool.connect()
  try {
    await requireOwner(client, actor, ['users:manage'])
    const result = await client.query<{
      user_id: string
      name: string
      email: string
      role: 'owner' | 'editor'
      disabled: boolean
      must_change_password: boolean
    }>(
      `select a.user_id, u."name", u."email", a.role, a.disabled,
        a.must_change_password
        from zeus_user_access a join "user" u on u."id" = a.user_id
        order by u."email"`,
    )
    return result.rows
  } finally {
    client.release()
  }
}

export async function getOwnAccess(userId: string) {
  const result = await identityPool.query<{
    role: 'owner' | 'editor'
    disabled: boolean
    must_change_password: boolean
  }>(
    'select role, disabled, must_change_password from zeus_user_access where user_id = $1',
    [userId],
  )
  const access = result.rows[0]
  if (!access || access.disabled) throw new Error('Unauthorized')
  return access
}

const updateSchema = z
  .object({
    role: z.enum(['owner', 'editor']).optional(),
    disabled: z.boolean().optional(),
  })
  .refine((input) => input.role !== undefined || input.disabled !== undefined)

export async function updateManagedUser(
  actor: Actor,
  targetUserId: string,
  input: z.input<typeof updateSchema>,
): Promise<void> {
  const change = updateSchema.parse(input)
  const client = await identityPool.connect()
  try {
    await client.query('begin')
    await requireOwner(client, actor, ['users:manage'])
    const current = await client.query<{
      role: 'owner' | 'editor'
      disabled: boolean
    }>(
      'select role, disabled from zeus_user_access where user_id = $1 for update',
      [targetUserId],
    )
    const old = current.rows[0]
    if (!old) throw new Error('User not found')
    const role = change.role ?? old.role
    const disabled = change.disabled ?? old.disabled
    if (old.role === 'owner' || role === 'owner') {
      await requireOwner(client, actor, ['users:manage', 'users:grant-owner'])
      await client.query('select pg_advisory_xact_lock(184760232)')
      if ((role !== 'owner' || disabled) && !old.disabled) {
        const owners = await client.query<{ count: string }>(
          "select count(*) from zeus_user_access where role = 'owner' and not disabled",
        )
        if (Number(owners.rows[0].count) <= 1) {
          throw new Error('Cannot disable the last active owner')
        }
      }
    }

    await client.query(
      `update zeus_user_access
        set role = $2, disabled = $3, updated_at = now()
        where user_id = $1`,
      [targetUserId, role, disabled],
    )
    await client.query(
      'update "user" set "role" = $2, "banned" = $3, "updatedAt" = now() where "id" = $1',
      [targetUserId, role === 'owner' ? 'admin' : 'user', disabled],
    )
    await client.query('delete from "session" where "userId" = $1', [
      targetUserId,
    ])
    await client.query(
      'update "apikey" set "enabled" = false, "updatedAt" = now() where "referenceId" = $1',
      [targetUserId],
    )
    await writeIdentityAudit(
      client,
      actor,
      'user.update',
      'user',
      targetUserId,
      {
        role,
        disabled,
      },
    )
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function resetManagedPassword(
  actor: Actor,
  targetUserId: string,
): Promise<string> {
  const password = temporaryPassword()
  const passwordHash = await hashPassword(password)
  const client = await identityPool.connect()
  try {
    await client.query('begin')
    await requireOwner(client, actor, ['users:manage'])
    const target = await client.query<{ role: string }>(
      'select role from zeus_user_access where user_id = $1 for update',
      [targetUserId],
    )
    if (!target.rows[0]) throw new Error('User not found')
    if (target.rows[0].role === 'owner') {
      await requireOwner(client, actor, ['users:manage', 'users:grant-owner'])
    }
    const account = await client.query(
      `update "account" set "password" = $2, "updatedAt" = now()
        where "userId" = $1 and "providerId" = 'credential'`,
      [targetUserId, passwordHash],
    )
    if (account.rowCount !== 1) throw new Error('Credential account not found')
    await client.query(
      'update zeus_user_access set must_change_password = true, updated_at = now() where user_id = $1',
      [targetUserId],
    )
    await client.query('delete from "session" where "userId" = $1', [
      targetUserId,
    ])
    await client.query(
      'update "apikey" set "enabled" = false, "updatedAt" = now() where "referenceId" = $1',
      [targetUserId],
    )
    await writeIdentityAudit(
      client,
      actor,
      'user.password_reset',
      'user',
      targetUserId,
    )
    await client.query('commit')
    return password
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 16 || newPassword.length > 128) {
    throw new Error('New password must contain 16 to 128 characters')
  }
  const client = await identityPool.connect()
  try {
    await client.query('begin')
    const access = await client.query<{ disabled: boolean }>(
      'select disabled from zeus_user_access where user_id = $1 for update',
      [userId],
    )
    if (!access.rows[0] || access.rows[0].disabled) throw new Error('Forbidden')
    const account = await client.query<{ id: string; password: string | null }>(
      `select "id", "password" from "account"
        where "userId" = $1 and "providerId" = 'credential' for update`,
      [userId],
    )
    const credential = account.rows[0]
    if (
      !credential?.password ||
      !(await verifyPassword({
        hash: credential.password,
        password: currentPassword,
      }))
    ) {
      throw new Error('Current password is incorrect')
    }
    const passwordHash = await hashPassword(newPassword)
    await client.query(
      'update "account" set "password" = $2, "updatedAt" = now() where "id" = $1',
      [credential.id, passwordHash],
    )
    await client.query(
      'update zeus_user_access set must_change_password = false, updated_at = now() where user_id = $1',
      [userId],
    )
    await client.query('delete from "session" where "userId" = $1', [userId])
    await writeIdentityAudit(
      client,
      { userId, channel: 'admin' },
      'user.password_change',
      'user',
      userId,
    )
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function listManagedSessions(actor: Actor, targetUserId: string) {
  const client = await identityPool.connect()
  try {
    await requireOwner(client, actor, ['users:manage'])
    const target = await client.query<{ role: string }>(
      'select role from zeus_user_access where user_id = $1',
      [targetUserId],
    )
    if (!target.rows[0]) throw new Error('User not found')
    if (target.rows[0].role === 'owner') {
      await requireOwner(client, actor, ['users:manage', 'users:grant-owner'])
    }
    const sessions = await client.query<{
      id: string
      createdAt: Date
      expiresAt: Date
    }>(
      'select "id", "createdAt", "expiresAt" from "session" where "userId" = $1 order by "createdAt" desc',
      [targetUserId],
    )
    return sessions.rows
  } finally {
    client.release()
  }
}

export async function revokeManagedSession(
  actor: Actor,
  targetUserId: string,
  sessionId: string,
): Promise<void> {
  const client = await identityPool.connect()
  try {
    await client.query('begin')
    await requireOwner(client, actor, ['users:manage'])
    const target = await client.query<{ role: string }>(
      'select role from zeus_user_access where user_id = $1',
      [targetUserId],
    )
    if (!target.rows[0]) throw new Error('User not found')
    if (target.rows[0].role === 'owner') {
      await requireOwner(client, actor, ['users:manage', 'users:grant-owner'])
    }
    const removed = await client.query(
      'delete from "session" where "id" = $1 and "userId" = $2 returning "id"',
      [sessionId, targetUserId],
    )
    if (!removed.rowCount) throw new Error('Session not found')
    await writeIdentityAudit(
      client,
      actor,
      'session.revoke',
      'session',
      sessionId,
      {
        targetUserId,
      },
    )
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
