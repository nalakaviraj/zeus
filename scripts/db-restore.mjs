import { spawn } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'

const backup = process.argv[2]
const target = process.argv[3]?.replace(/^--database=/, '')
if (!backup || !target || !/^zeus_restore_[a-z0-9_]+$/.test(target)) {
  throw new Error(
    'Usage: db:restore <backup.dump> --database=zeus_restore_name',
  )
}
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required')
const username = decodeURIComponent(new URL(url).username)
if (!/^[a-zA-Z0-9_]+$/.test(username))
  throw new Error('Unsupported local database user')

async function command(args, input) {
  const child = spawn('docker', ['compose', 'exec', '-T', 'db', ...args], {
    stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
  })
  let stderr = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (data) => {
    stderr += data.slice(0, 4096)
  })
  child.stdout.resume()
  const exit = new Promise((done) => child.on('close', done))
  if (input) await pipeline(createReadStream(input), child.stdin)
  if ((await exit) !== 0) throw new Error(stderr || 'Database command failed')
}

await command(['createdb', '-U', username, target])
await command(
  ['pg_restore', '-U', username, '-d', target, '--no-owner', '--no-privileges'],
  backup,
)
console.log(`Database restored into disposable database: ${target}`)
