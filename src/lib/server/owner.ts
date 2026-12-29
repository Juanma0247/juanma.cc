import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'

// Endpoints only the owner may call: the web, Android and Windows apps send
// the Firebase session token. Checking it needs no credentials, only the
// project id, so it also works on a local server.
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
}
const NAME = 'owner-check'

export const preflight = () => new Response(null, { status: 204, headers: HEADERS })

export const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' } })

export async function isOwner(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return false
  try {
    const app = getApps().find(a => a.name === NAME) ?? initializeApp({ projectId: FIREBASE_CONFIG.projectId }, NAME)
    const user = await getAuth(app).verifyIdToken(token)
    return user.email_verified === true && isAllowed(user)
  } catch {
    return false
  }
}
