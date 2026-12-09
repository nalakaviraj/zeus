import { apiKey } from '@better-auth/api-key'
import { betterAuth } from 'better-auth'
import { admin } from 'better-auth/plugins'
import { identityPool } from './db'

const secret = process.env.AUTH_SECRET

if (!secret) throw new Error('AUTH_SECRET is required for Zeus identity')

export const auth = betterAuth({
  database: identityPool,
  secret,
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 16,
  },
  rateLimit: {
    enabled: true,
    storage: 'database',
  },
  plugins: [admin(), apiKey()],
})
