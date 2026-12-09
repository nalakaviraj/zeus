import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const ownerKey = process.env.ZEUS_TEST_OWNER_KEY!
const limitedKey = process.env.ZEUS_TEST_LIMITED_KEY!
const limitedKeyId = process.env.ZEUS_TEST_LIMITED_KEY_ID!

test('the API description names every identity route', async () => {
  const document = JSON.parse(
    await readFile('docs/openapi-agent-v1.json', 'utf8'),
  ) as {
    openapi: string
    paths: Record<string, Record<string, unknown>>
  }
  expect(document.openapi).toBe('3.1.0')
  for (const [path, method] of [
    ['/users', 'get'],
    ['/users', 'post'],
    ['/users/{id}', 'patch'],
    ['/users/{id}/sessions', 'get'],
    ['/users/{id}/sessions/{sessionId}', 'delete'],
    ['/users/{id}/reset-password', 'post'],
    ['/keys', 'get'],
    ['/keys', 'post'],
    ['/keys/{id}', 'delete'],
  ])
    expect(document.paths[path]?.[method]).toBeDefined()
})

test('the agent route requires a valid, scoped key', async ({ request }) => {
  const noKey = await request.get('/api/agent/v1/users')
  expect(noKey.status()).toBe(401)
  const limited = await request.get('/api/agent/v1/users', {
    headers: { Authorization: `Bearer ${limitedKey}` },
  })
  expect(limited.status()).toBe(403)
  const owner = await request.get('/api/agent/v1/users', {
    headers: { Authorization: `Bearer ${ownerKey}` },
  })
  expect(owner.status()).toBe(200)
  expect(await owner.json()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ role: 'owner' }),
      expect.objectContaining({ role: 'editor' }),
    ]),
  )
})

test('library admin, signup and raw key routes are closed', async ({
  request,
}) => {
  for (const path of [
    '/api/auth/sign-up/email',
    '/api/auth/admin/create-user',
    '/api/auth/api-key/create',
  ]) {
    const response = await request.post(path, { data: {} })
    expect(response.status()).toBe(404)
  }
})

test('revoked agent keys fail on the next request', async ({ request }) => {
  const revoked = await request.delete(`/api/agent/v1/keys/${limitedKeyId}`, {
    headers: { Authorization: `Bearer ${ownerKey}` },
  })
  expect(revoked.status()).toBe(200)
  const retry = await request.get('/api/agent/v1/users', {
    headers: { Authorization: `Bearer ${limitedKey}` },
  })
  expect(retry.status()).toBe(401)
})

test('malformed agent input returns a client error', async ({ request }) => {
  const response = await request.post('/api/agent/v1/keys', {
    headers: { Authorization: `Bearer ${ownerKey}` },
    data: '{broken',
  })
  expect(response.status()).toBe(400)
})
