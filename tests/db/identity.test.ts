import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { afterAll, beforeAll, expect, test } from 'vitest'
import pg from 'pg'

const baseUrl = process.env.DATABASE_URL
if (!baseUrl) throw new Error('DATABASE_URL is required for database tests')

const databaseName = `zeus_test_${randomBytes(6).toString('hex')}`
const testUrl = new URL(baseUrl)
testUrl.pathname = `/${databaseName}`
const adminUrl = new URL(baseUrl)
adminUrl.pathname = '/postgres'

const adminPool = new pg.Pool({ connectionString: adminUrl.toString() })

beforeAll(async () => {
  await adminPool.query(`create database "${databaseName}"`)
  process.env.DATABASE_URL = testUrl.toString()
  execFileSync(process.execPath, ['scripts/db-migrate.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'pipe',
  })
}, 120_000)

afterAll(async () => {
  const { identityPool } = await import('../../src/lib/identity/db')
  await identityPool.end()
  await adminPool.query(`drop database "${databaseName}" with (force)`)
  await adminPool.end()
  process.env.DATABASE_URL = baseUrl
}, 120_000)

test('owner and editor sign in; only the owner can create users', async () => {
  const {
    bootstrapOwner,
    changeOwnPassword,
    createManagedUser,
    resetManagedPassword,
    updateManagedUser,
  } = await import('../../src/lib/identity/accounts')
  const { auth } = await import('../../src/lib/identity/auth')
  const { identityPool } = await import('../../src/lib/identity/db')
  const { issueAgentKey, listAgentKeys, revokeAgentKey } =
    await import('../../src/lib/identity/keys')

  const owner = await bootstrapOwner({
    name: 'Test Owner',
    email: 'owner@example.test',
  })
  const ownerLogin = await auth.api.signInEmail({
    body: { email: owner.email, password: owner.password },
  })
  expect(ownerLogin.user.id).toBe(owner.userId)
  await expect(
    createManagedUser(
      { userId: owner.userId, channel: 'admin' },
      { name: 'Too Early', email: 'too-early@example.test', role: 'editor' },
    ),
  ).rejects.toThrow('Forbidden')
  await changeOwnPassword(
    owner.userId,
    owner.password,
    'new-owner-password-1234',
  )

  const editor = await createManagedUser(
    { userId: owner.userId, channel: 'admin' },
    { name: 'Test Editor', email: 'editor@example.test', role: 'editor' },
  )
  const editorLogin = await auth.api.signInEmail({
    body: { email: editor.email, password: editor.temporaryPassword },
  })
  expect(editorLogin.user.id).toBe(editor.userId)

  const ownerKey = await issueAgentKey(
    { userId: owner.userId, channel: 'admin' },
    {
      userId: owner.userId,
      name: 'Test account key',
      scopes: ['users:manage', 'keys:manage'],
    },
  )
  const keyVerification = await auth.api.verifyApiKey({
    body: { key: ownerKey.key },
  })
  expect(keyVerification.valid).toBe(true)
  expect(keyVerification.key?.id).toBe(ownerKey.id)
  const listed = await listAgentKeys({ userId: owner.userId, channel: 'admin' })
  expect(listed.find((key) => key.id === ownerKey.id)).toMatchObject({
    scopes: ['users:manage', 'keys:manage'],
  })
  expect(JSON.stringify(listed)).not.toContain(ownerKey.key)
  await expect(
    createManagedUser(
      { userId: owner.userId, keyId: ownerKey.id, channel: 'agent' },
      {
        name: 'Denied Owner',
        email: 'denied-owner@example.test',
        role: 'owner',
      },
    ),
  ).rejects.toThrow('Forbidden')
  await expect(
    issueAgentKey(
      { userId: owner.userId, channel: 'admin' },
      {
        userId: editor.userId,
        name: 'Invalid editor key',
        scopes: ['users:manage'],
      },
    ),
  ).rejects.toThrow('Target account is not active')
  await revokeAgentKey({ userId: owner.userId, channel: 'admin' }, ownerKey.id)
  const revoked = await auth.api.verifyApiKey({ body: { key: ownerKey.key } })
  expect(revoked.valid).toBe(false)

  await expect(
    createManagedUser(
      { userId: editor.userId, channel: 'admin' },
      { name: 'Denied', email: 'denied@example.test', role: 'owner' },
    ),
  ).rejects.toThrow('Forbidden')
  await expect(
    bootstrapOwner({ name: 'Second Owner', email: 'second@example.test' }),
  ).rejects.toThrow('An owner already exists')

  const access = await identityPool.query(
    `select role, must_change_password from zeus_user_access
      where user_id = $1`,
    [editor.userId],
  )
  expect(access.rows[0]).toMatchObject({
    role: 'editor',
    must_change_password: true,
  })
  await expect(
    updateManagedUser(
      { userId: owner.userId, channel: 'admin' },
      owner.userId,
      { disabled: true },
    ),
  ).rejects.toThrow('Cannot disable the last active owner')

  await updateManagedUser(
    { userId: owner.userId, channel: 'admin' },
    editor.userId,
    { disabled: true },
  )
  await expect(
    auth.api.signInEmail({
      body: { email: editor.email, password: editor.temporaryPassword },
    }),
  ).rejects.toThrow()
  const sessions = await identityPool.query(
    'select count(*) from "session" where "userId" = $1',
    [editor.userId],
  )
  expect(Number(sessions.rows[0].count)).toBe(0)
  await updateManagedUser(
    { userId: owner.userId, channel: 'admin' },
    editor.userId,
    { disabled: false },
  )
  const resetPassword = await resetManagedPassword(
    { userId: owner.userId, channel: 'admin' },
    editor.userId,
  )
  await expect(
    auth.api.signInEmail({
      body: { email: editor.email, password: editor.temporaryPassword },
    }),
  ).rejects.toThrow()
  const resetLogin = await auth.api.signInEmail({
    body: { email: editor.email, password: resetPassword },
  })
  expect(resetLogin.user.id).toBe(editor.userId)
  await changeOwnPassword(
    editor.userId,
    resetPassword,
    'new-editor-password-1234',
  )
  const changed = await identityPool.query(
    'select must_change_password from zeus_user_access where user_id = $1',
    [editor.userId],
  )
  expect(changed.rows[0].must_change_password).toBe(false)
  await expect(
    issueAgentKey(
      { userId: owner.userId, channel: 'admin' },
      {
        userId: editor.userId,
        name: 'Invalid editor key',
        scopes: ['users:manage'],
      },
    ),
  ).rejects.toThrow('Owner scope requires an owner account')

  const editorKey = await issueAgentKey(
    { userId: owner.userId, channel: 'admin' },
    { userId: editor.userId, name: 'Editor read key', scopes: ['pages:read'] },
  )
  await updateManagedUser(
    { userId: owner.userId, channel: 'admin' },
    editor.userId,
    { disabled: true },
  )
  const disabledKey = await auth.api.verifyApiKey({
    body: { key: editorKey.key },
  })
  expect(disabledKey.valid).toBe(false)

  const audit = await identityPool.query(
    'select action from audit_events order by created_at, action',
  )
  expect(audit.rows.map((row) => row.action)).toContain('owner.bootstrap')
  expect(audit.rows.map((row) => row.action)).toContain('user.create')
  expect(audit.rows.map((row) => row.action)).toContain('user.password_change')
  expect(audit.rows.map((row) => row.action)).toContain('user.password_reset')
}, 120_000)
