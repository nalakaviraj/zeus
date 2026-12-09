import { createInterface } from 'node:readline/promises'
import { bootstrapOwner } from '../src/lib/identity/accounts'

const values = new Map(
  process.argv.slice(2).map((argument) => {
    const [name, ...value] = argument.replace(/^--/, '').split('=')
    return [name, value.join('=')]
  }),
)

const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
})

try {
  const email =
    values.get('email') || (await terminal.question('Owner email: '))
  const name = values.get('name') || (await terminal.question('Owner name: '))
  const owner = await bootstrapOwner({ email, name })
  console.log(`Owner ID: ${owner.userId}`)
  console.log(`Owner email: ${owner.email}`)
  console.log(`Temporary password (shown once): ${owner.password}`)
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Could not create owner',
  )
  process.exitCode = 1
} finally {
  terminal.close()
}
