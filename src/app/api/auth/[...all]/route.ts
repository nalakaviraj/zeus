import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/lib/identity'

const handler = toNextJsHandler(auth)

// Better Auth's admin and key endpoints have different authority rules from
// Zeus. Keep them private to server services and expose only session login.
export async function GET(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname
  if (path !== '/api/auth/get-session')
    return new Response(null, { status: 404 })
  return handler.GET(request)
}

export async function POST(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname
  if (path !== '/api/auth/sign-in/email' && path !== '/api/auth/sign-out') {
    return new Response(null, { status: 404 })
  }
  return handler.POST(request)
}
