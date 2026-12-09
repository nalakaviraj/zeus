import type { PoolClient } from 'pg'
import type { Actor } from './policy'

export async function writeIdentityAudit(
  client: PoolClient,
  actor: Actor | null,
  action: string,
  resourceType: string,
  resourceId: string,
  detail: Record<string, string | number | boolean> = {},
): Promise<void> {
  await client.query(
    `insert into audit_events
      (actor_user_id, actor_key_id, channel, action, resource_type, resource_id, detail)
      values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      actor?.userId ?? null,
      actor?.keyId ?? null,
      actor?.channel ?? 'bootstrap',
      action,
      resourceType,
      resourceId,
      detail,
    ],
  )
}
