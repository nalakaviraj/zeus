import { z } from 'zod'
import {
  createManagedUser,
  issueAgentKey,
  listAgentKeys,
  listManagedSessions,
  listManagedUsers,
  resetManagedPassword,
  revokeAgentKey,
  revokeManagedSession,
  updateManagedUser,
} from '@/lib/identity'
import { identityHttpError, readJsonBody } from '@/lib/identity/http'
import { requireAgentActor } from '@/lib/identity/request'

type Context = { params: Promise<{ path: string[] }> }
const userId = z.string().min(1).max(128)

async function run(
  request: Request,
  context: Context,
  method: string,
): Promise<Response> {
  try {
    const actor = await requireAgentActor(request)
    const path = (await context.params).path
    const json = (data: unknown, status = 200) =>
      Response.json(data, {
        status,
        headers: { 'Cache-Control': 'no-store' },
      })

    if (path.length === 1 && path[0] === 'users') {
      if (method === 'GET') return json(await listManagedUsers(actor))
      if (method === 'POST')
        return json(
          await createManagedUser(actor, readUser(await readJsonBody(request))),
          201,
        )
    }
    if (path.length === 2 && path[0] === 'users') {
      if (method === 'PATCH') {
        await updateManagedUser(
          actor,
          userId.parse(path[1]),
          readUpdate(await readJsonBody(request)),
        )
        return json({ ok: true })
      }
    }
    if (
      path.length === 3 &&
      path[0] === 'users' &&
      path[2] === 'sessions' &&
      method === 'GET'
    ) {
      return json(await listManagedSessions(actor, userId.parse(path[1])))
    }
    if (
      path.length === 4 &&
      path[0] === 'users' &&
      path[2] === 'sessions' &&
      method === 'DELETE'
    ) {
      await revokeManagedSession(
        actor,
        userId.parse(path[1]),
        userId.parse(path[3]),
      )
      return json({ ok: true })
    }
    if (
      path.length === 3 &&
      path[0] === 'users' &&
      path[2] === 'reset-password' &&
      method === 'POST'
    ) {
      const temporaryPassword = await resetManagedPassword(
        actor,
        userId.parse(path[1]),
      )
      return json({ temporaryPassword })
    }
    if (path.length === 1 && path[0] === 'keys') {
      if (method === 'GET') return json(await listAgentKeys(actor))
      if (method === 'POST')
        return json(
          await issueAgentKey(actor, await readJsonBody(request)),
          201,
        )
    }
    if (path.length === 2 && path[0] === 'keys' && method === 'DELETE') {
      await revokeAgentKey(actor, userId.parse(path[1]))
      return json({ ok: true })
    }
    return json({ error: 'Not found' }, 404)
  } catch (error) {
    return identityHttpError(error)
  }
}

const readUser = (value: unknown) =>
  z
    .object({
      name: z.string(),
      email: z.string(),
      role: z.enum(['owner', 'editor']),
    })
    .strict()
    .parse(value)

const readUpdate = (value: unknown) =>
  z
    .object({
      role: z.enum(['owner', 'editor']).optional(),
      disabled: z.boolean().optional(),
    })
    .strict()
    .parse(value)

export const GET = (request: Request, context: Context) =>
  run(request, context, 'GET')
export const POST = (request: Request, context: Context) =>
  run(request, context, 'POST')
export const PATCH = (request: Request, context: Context) =>
  run(request, context, 'PATCH')
export const DELETE = (request: Request, context: Context) =>
  run(request, context, 'DELETE')
