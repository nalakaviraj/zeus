import { expect, test } from 'vitest'
import { agentScopes, ownerOnlyScopes } from '../../src/lib/identity/scopes'

test('agent scopes stay unique and owner-only scopes stay in the catalog', () => {
  expect(new Set(agentScopes).size).toBe(agentScopes.length)
  for (const scope of ownerOnlyScopes) expect(agentScopes).toContain(scope)
})
