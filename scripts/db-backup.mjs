import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { chmod, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required')
const source = new URL(url)
const database = decodeURIComponent(source.pathname.slice(1))
const username = decodeURIComponent(source.username)
if (!/^[a-zA-Z0-9_]+$/.test(database) || !/^[a-zA-Z0-9_]+$/.test(username)) {
  throw new Error('Unsupported local database name or user')
}
const directory = resolve('.zeus-backups')
await mkdir(directory, { recursive: true, mode: 0o700 })
await chmod(directory, 0o700)
const destination = resolve(
  process.argv[2] ?? `${directory}/${database}-${Date.now()}.dump`,
)

const child = spawn(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    'db',
    'pg_dump',
    '-U',
    username,
    '-d',
    database,
    '-Fc',
  ],
  {
    stdio: ['ignore', 'pipe', 'pipe'],
  },
)
let stderr = ''
child.stderr.setEncoding('utf8')
child.stderr.on('data', (data) => {
  stderr += data.slice(0, 4096)
})
const exit = new Promise((done) => child.on('close', done))
try {
  await pipeline(
    child.stdout,
    createWriteStream(destination, { flags: 'wx', mode: 0o600 }),
  )
  if ((await exit) !== 0) throw new Error(stderr || 'pg_dump failed')
  console.log(`Database backup created: ${destination}`)
} catch (error) {
  child.kill()
  await rm(destination, { force: true })
  throw error
}
