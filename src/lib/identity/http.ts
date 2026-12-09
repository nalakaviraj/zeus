import { ZodError } from 'zod'

export function identityHttpError(error: unknown): Response {
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: 'Invalid input',
        fields: error.issues.map((issue) => issue.path.join('.')),
      },
      { status: 400 },
    )
  }
  if (error instanceof Error) {
    if (error.message === 'Unauthorized')
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    if (
      error.message === 'Forbidden' ||
      error.message === 'Target account is not active' ||
      error.message === 'Owner scope requires an owner account'
    ) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (error.message.endsWith('not found'))
      return Response.json({ error: 'Not found' }, { status: 404 })
    if ('code' in error && error.code === '23505') {
      return Response.json({ error: 'Record already exists' }, { status: 409 })
    }
    if (error.message === 'Cannot disable the last active owner') {
      return Response.json({ error: error.message }, { status: 409 })
    }
    if (error.message === 'Invalid request body') {
      return Response.json({ error: 'Invalid request body' }, { status: 400 })
    }
  }
  return Response.json({ error: 'Request failed' }, { status: 500 })
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const body = await request.text()
  if (body.length > 32_768) throw new Error('Invalid request body')
  try {
    return JSON.parse(body) as unknown
  } catch {
    throw new Error('Invalid request body')
  }
}
