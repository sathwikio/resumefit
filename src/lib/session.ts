import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

export const sessionCookie = 'resumefit_session'
export const sessionSeconds = 12 * 60 * 60

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

export function matchesPassword(supplied: string, password: string) {
  return timingSafeEqual(digest(supplied), digest(password))
}

function signature(expiry: string, password: string) {
  return createHmac('sha256', password).update(`resumefit/session/v1:${expiry}`).digest()
}

export function createSession(password: string) {
  const expiry = String(Math.floor(Date.now() / 1000) + sessionSeconds)
  return `${expiry}.${signature(expiry, password).toString('hex')}`
}

export async function hasSession() {
  const password = process.env.APP_PASSWORD
  const token = (await cookies()).get(sessionCookie)?.value
  if (!password || !token || !/^\d{10}\.[\da-f]{64}$/.test(token)) return false
  const [expiry, mac] = token.split('.')
  return Number(expiry) > Date.now() / 1000
    && timingSafeEqual(Buffer.from(mac, 'hex'), signature(expiry, password))
}

export function isCrossSite(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  return site === 'cross-site' || site === 'same-site'
}
