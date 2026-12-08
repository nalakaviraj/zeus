import { createHash, randomBytes } from 'node:crypto'
import {
  chmod,
  lstat,
  mkdir,
  open,
  readFile,
  symlink,
  unlink,
} from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const checkout = resolve('.')
const link = join(checkout, '.env.local')
const checkoutId = createHash('sha256')
  .update(checkout)
  .digest('hex')
  .slice(0, 16)
const privateDirectory = join(homedir(), '.config', 'zeus-cms', checkoutId)
const target = join(privateDirectory, '.env.local')

await mkdir(privateDirectory, { recursive: true, mode: 0o700 })
await chmod(privateDirectory, 0o700)

let existing
try {
  existing = await lstat(link)
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
}

if (existing?.isSymbolicLink()) {
  console.log(
    '.env.local already links to private local credentials; left it unchanged.',
  )
  process.exit(0)
}

const password = randomBytes(24).toString('base64url')
const secret = randomBytes(48).toString('base64url')
const newContent = [
  `DATABASE_URL=postgresql://zeus:${password}@127.0.0.1:55432/zeus`,
  'POSTGRES_USER=zeus',
  'POSTGRES_DB=zeus',
  `POSTGRES_PASSWORD=${password}`,
  `AUTH_SECRET=${secret}`,
  'BETTER_AUTH_URL=http://localhost:3000',
  '',
].join('\n')

const file = await open(target, 'wx', 0o600)
try {
  await file.writeFile(existing ? await readFile(link) : newContent)
} finally {
  await file.close()
}
await chmod(target, 0o600)

if (existing) await unlink(link)
await symlink(target, link)
console.log(
  existing
    ? 'Moved .env.local into private local storage.'
    : 'Created private local credentials.',
)
