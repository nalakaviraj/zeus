import { expect, test } from 'vitest'
import { keyHasScope } from '../../src/lib/identity/policy'

test('a key grants only an explicitly listed operation', () => {
  const permissions = JSON.stringify({
    pages: ['read', 'write'],
    users: ['manage'],
  })
  expect(keyHasScope(permissions, 'pages:read')).toBe(true)
  expect(keyHasScope(permissions, 'pages:publish')).toBe(false)
  expect(keyHasScope(permissions, 'users:grant-owner')).toBe(false)
  expect(keyHasScope('malformed', 'pages:read')).toBe(false)
  expect(keyHasScope('{"pages":"read"}', 'pages:read')).toBe(false)
})
