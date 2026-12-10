import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import pg from 'pg'

const exec = promisify(execFile)
const baseUrl = process.env.DATABASE_URL
if (!baseUrl) throw new Error('DATABASE_URL is required')
const suffix = randomBytes(6).toString('hex')
const database = `zeus_stage_${suffix}`
const restored = `zeus_restore_${suffix}`
const testUrl = new URL(baseUrl)
testUrl.pathname = `/${database}`
const adminUrl = new URL(baseUrl)
adminUrl.pathname = '/postgres'
const adminPool = new pg.Pool({ connectionString: adminUrl.toString() })
const backup = resolve(`.zeus-backups/stage-${suffix}.dump`)
const port = 3101
let server: ReturnType<typeof spawn> | null = null
let identityPool: pg.Pool | null = null

async function run(
  program: string,
  args: string[],
  environment: NodeJS.ProcessEnv,
) {
  const sensitive = [
    environment.DATABASE_URL,
    environment.AUTH_SECRET,
    ...Object.entries(environment)
      .filter(
        ([name]) =>
          name.startsWith('ZEUS_TEST_') &&
          (name.endsWith('_PASSWORD') || name.endsWith('_KEY')),
      )
      .map(([, value]) => value),
  ].filter((value): value is string => Boolean(value))
  const redact = (value: string) =>
    sensitive.reduce(
      (text, secret) => text.replaceAll(secret, '[redacted]'),
      value,
    )
  try {
    const result = await exec(program, args, {
      env: environment,
      maxBuffer: 4 * 1024 * 1024,
    })
    if (result.stdout.trim()) console.log(redact(result.stdout.trim()))
    if (result.stderr.trim()) console.error(redact(result.stderr.trim()))
  } catch (error) {
    const failed = error as Error & { stdout?: string; stderr?: string }
    if (failed.stdout) console.error(redact(failed.stdout))
    if (failed.stderr) console.error(redact(failed.stderr))
    throw new Error(`${program} ${args[0] ?? ''} failed`)
  }
}

async function waitForApp() {
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    if (server && (server.exitCode !== null || server.signalCode !== null))
      throw new Error('Test app exited before becoming ready')
    try {
      const result = await fetch(`http://localhost:${port}/`, {
        signal: AbortSignal.timeout(5_000),
      })
      if (result.ok) return
    } catch {
      /* The server is still starting. */
    }
    await new Promise((done) => setTimeout(done, 500))
  }
  throw new Error('Test app did not become ready')
}

try {
  await adminPool.query(`create database "${database}"`)
  process.env.DATABASE_URL = testUrl.toString()
  process.env.BETTER_AUTH_URL = `http://localhost:${port}`
  const environment = { ...process.env }
  await run(process.execPath, ['scripts/db-migrate.mjs'], environment)

  const accounts = await import('../src/lib/identity/accounts')
  const keys = await import('../src/lib/identity/keys')
  const databaseModule = await import('../src/lib/identity/db')
  identityPool = databaseModule.identityPool

  const owner = await accounts.bootstrapOwner({
    name: 'Stage Owner',
    email: `owner-${suffix}@example.test`,
  })
  const ownerPassword = randomBytes(24).toString('base64url')
  await accounts.changeOwnPassword(owner.userId, owner.password, ownerPassword)
  const editor = await accounts.createManagedUser(
    { userId: owner.userId, channel: 'admin' },
    {
      name: 'Stage Editor',
      email: `editor-${suffix}@example.test`,
      role: 'editor',
    },
  )
  const editorPassword = randomBytes(24).toString('base64url')
  await accounts.changeOwnPassword(
    editor.userId,
    editor.temporaryPassword,
    editorPassword,
  )
  const ownerKey = await keys.issueAgentKey(
    { userId: owner.userId, channel: 'admin' },
    {
      userId: owner.userId,
      name: 'Stage owner key',
      scopes: ['users:manage', 'keys:manage'],
    },
  )
  const limitedKey = await keys.issueAgentKey(
    { userId: owner.userId, channel: 'admin' },
    { userId: owner.userId, name: 'Stage limited key', scopes: ['pages:read'] },
  )

  await run(process.execPath, ['scripts/db-backup.mjs', backup], environment)
  await run(
    process.execPath,
    ['scripts/db-restore.mjs', backup, `--database=${restored}`],
    environment,
  )
  const restoreUrl = new URL(baseUrl)
  restoreUrl.pathname = `/${restored}`
  const restoredPool = new pg.Pool({ connectionString: restoreUrl.toString() })
  try {
    const before = await identityPool.query(
      'select count(*)::int as count from zeus_user_access',
    )
    const after = await restoredPool.query(
      'select count(*)::int as count from zeus_user_access',
    )
    const audit = await restoredPool.query(
      'select count(*)::int as count from audit_events',
    )
    if (
      before.rows[0].count !== after.rows[0].count ||
      audit.rows[0].count < 4
    ) {
      throw new Error('Restored account or audit counts differ')
    }
    console.log('Disposable database restore matched account and audit counts.')
  } finally {
    await restoredPool.end()
  }

  const testEnvironment = {
    ...environment,
    ZEUS_TEST_URL: `http://localhost:${port}`,
    ZEUS_TEST_OWNER_EMAIL: owner.email,
    ZEUS_TEST_OWNER_PASSWORD: ownerPassword,
    ZEUS_TEST_EDITOR_EMAIL: editor.email,
    ZEUS_TEST_EDITOR_PASSWORD: editorPassword,
    ZEUS_TEST_OWNER_KEY: ownerKey.key,
    ZEUS_TEST_LIMITED_KEY: limitedKey.key,
    ZEUS_TEST_LIMITED_KEY_ID: limitedKey.id,
  }
  server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-p', String(port)],
    {
      env: environment,
      stdio: 'ignore',
    },
  )
  await waitForApp()
  await run('npm', ['run', 'test:e2e'], testEnvironment)
  await run('npm', ['run', 'test:api'], testEnvironment)
  await run('npm', ['run', 'test:a11y'], testEnvironment)
} finally {
  if (server && server.exitCode === null) server.kill('SIGTERM')
  if (identityPool) await identityPool.end()
  await adminPool.query(`drop database if exists "${restored}" with (force)`)
  await adminPool.query(`drop database if exists "${database}" with (force)`)
  await adminPool.end()
  await rm(backup, { force: true })
  process.env.DATABASE_URL = baseUrl
}
