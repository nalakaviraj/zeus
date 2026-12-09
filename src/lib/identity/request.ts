import { headers } from 'next/headers'
import { auth } from './auth'
import { identityPool } from './db'
import type { Actor } from './policy'

export async function currentAdminActor(): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.id) return null
  const access = await identityPool.query<{
    disabled: boolean
  }>('select disabled from zeus_user_access where user_id = $1', [
    session.user.id,
  ])
  if (!access.rows[0] || access.rows[0].disabled) return null
  return { userId: session.user.id, channel: 'admin' }
}

export async function requireAdminActor(): Promise<Actor> {
  const actor = await currentAdminActor()
  if (!actor) throw new Error('Unauthorized')
  return actor
}

export async function requireAgentActor(request: Request): Promise<Actor> {
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) throw new Error('Unauthorized')
  const key = authorization.slice('Bearer '.length)
  if (!key || key.includes(' ')) throw new Error('Unauthorized')
  try {
    const result = await auth.api.verifyApiKey({ body: { key } })
    if (!result.valid || !result.key?.id || !result.key.referenceId) {
      throw new Error('Unauthorized')
    }
    return {
      userId: result.key.referenceId,
      keyId: result.key.id,
      channel: 'agent',
    }
  } catch {
    throw new Error('Unauthorized')
  }
}
