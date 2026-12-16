import { NextRequest, NextResponse } from 'next/server'
import { errorReply, readBody, reply } from '@/lib/http'
import { createSession, isCrossSite, matchesPassword, sessionCookie, sessionSeconds } from '@/lib/session'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const password = process.env.APP_PASSWORD
  if (!password) return reply({ error: 'Set APP_PASSWORD on the server first.' }, 503)
  if (isCrossSite(request)) return reply({ error: 'Forbidden.' }, 403)
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return reply({ error: 'Expected a sign-in form.' }, 415)
  }

  try {
    const form = new URLSearchParams((await readBody(request, 4096, 'Password is too long.')).toString())
    const supplied = form.get('password')
    const signedIn = supplied !== null && matchesPassword(supplied, password)
    const response = new NextResponse(null, {
      status: 303,
      headers: { Location: signedIn ? '/' : '/?auth=invalid', 'Cache-Control': 'no-store' },
    })
    if (signedIn) {
      const protocol = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol
      response.cookies.set(sessionCookie, createSession(password), {
        httpOnly: true,
        sameSite: 'strict',
        secure: protocol === 'https' || protocol === 'https:',
        path: '/',
        maxAge: sessionSeconds,
      })
    }
    return response
  } catch (error) {
    return errorReply(error, 'Sign-in failed.')
  }
}
