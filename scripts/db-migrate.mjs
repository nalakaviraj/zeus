import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import pg from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is required')

const directory = resolve('db')
const files = (await readdir(directory))
  .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
  .sort()

const numbers = files.map((name) => name.slice(0, 3))
if (new Set(numbers).size !== numbers.length) {
  throw new Error('Two SQL files use the same number')
}

const pool = new pg.Pool({ connectionString })
const client = await pool.connect()

try {
  await client.query('select pg_advisory_lock(184760231)')
  await client.query(`
    create table if not exists zeus_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `)

  const result = await client.query('select name from zeus_migrations')
  const applied = new Set(result.rows.map((row) => row.name))

  for (const name of files) {
    if (applied.has(name)) {
      console.log(`Already applied: ${name}`)
      continue
    }

    const sql = await readFile(resolve(directory, name), 'utf8')
    await client.query('begin')
    try {
      await client.query(sql)
      await client.query('insert into zeus_migrations (name) values ($1)', [
        name,
      ])
      await client.query('commit')
      console.log(`Applied: ${name}`)
    } catch (error) {
      await client.query('rollback')
      throw new Error(`Could not apply ${name}`, { cause: error })
    }
  }
} finally {
  await client.query('select pg_advisory_unlock(184760231)')
  client.release()
  await pool.end()
}
