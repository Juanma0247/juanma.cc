import { applicationDefault } from 'firebase-admin/app'
import { FIREBASE_CONFIG } from '../notes/config.js'

// The Realtime Database over plain requests, with the credentials of the
// server: no connection stays open between requests, and a write can depend on
// what was read (ETag), which is what `update` does.
const credential = applicationDefault()
let access = { token: '', until: 0 }
async function bearer() {
  if (Date.now() > access.until) {
    const { access_token, expires_in } = await credential.getAccessToken()
    access = { token: access_token, until: Date.now() + (expires_in - 300) * 1000 }
  }
  return access.token
}

async function call(path: string, init: RequestInit = {}) {
  return fetch(`${FIREBASE_CONFIG.databaseURL}/${path}.json`, {
    ...init,
    headers: { Authorization: `Bearer ${await bearer()}`, ...init.headers },
    signal: AbortSignal.timeout(10000),
  })
}

export function database(base: string) {
  const at = (path: string) => `${base}/${path}`
  return {
    async get(path: string) {
      const res = await call(at(path))
      if (!res.ok) throw new Error(`database ${res.status}`)
      return res.json()
    },
    // fn(current) gives the next value, null to delete it, or undefined to
    // leave it. Resolves with whether it was written.
    async update(path: string, fn: (current: any) => unknown) {
      let res = await call(at(path), { headers: { 'X-Firebase-ETag': 'true' } })
      for (let i = 0; i < 8; i++) {
        if (!res.ok && res.status !== 412) throw new Error(`database ${res.status}`)
        const next = fn(await res.json())
        if (next === undefined) return false
        res = await call(at(path), { method: 'PUT', headers: { 'if-match': res.headers.get('etag') ?? '' }, body: JSON.stringify(next) })
        if (res.ok) return true
      }
      throw new Error('database busy')
    },
  }
}
