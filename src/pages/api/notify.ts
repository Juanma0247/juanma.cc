import type { APIRoute } from 'astro'
import { getDatabase, type Database } from 'firebase-admin/database'
import { PATHS } from '../../lib/chat/config.js'
import { es } from '../../lib/chat/i18n.js'
import { adminApp, notifyPhones } from '../../lib/server/admin'

export const prerender = false

// Push notification to the owner's phone when a visitor writes. The visitor's
// browser only says where to look: what is sent comes from the database, and
// each message is announced once, so calling this by hand achieves nothing.
const MAX_AGE = 10 * 60 * 1000
const TIMEOUT = 20 * 1000
const done = () => new Response(null, { status: 204 })

async function find(db: Database, kind: string, id: string) {
  if (kind === 'chat') {
    const th = (await db.ref(`${PATHS.threads}/${id}`).get()).val()
    if (th?.lastFrom !== 'visitor' || !th.last) return null
    return { at: th.last, title: es.notifyChat.replace('{name}', th.name || es.anonName), body: th.lastText ?? '' }
  }
  const [pending, published] = await Promise.all([PATHS.pending, PATHS.public].map(p => db.ref(`${p}/${id}`).get()))
  const c = pending.val() ?? published.val()
  if (!c || c.kind === 'owner') return null
  return { at: c.at, title: pending.exists() ? es.notifyComment : es.notifyPublished.replace('{name}', c.name || es.anonName), body: String(c.text).slice(0, 160) }
}

// The server sleeps between requests and an open connection would be dead on
// the next one, so it only lives while something is being sent.
let active = 0
async function withDatabase(send: (db: Database) => Promise<void>) {
  const db = getDatabase(adminApp())
  let timer: NodeJS.Timeout | undefined
  if (active++ === 0) db.goOnline()
  try {
    await Promise.race([
      send(db),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT) }),
    ])
  } finally {
    clearTimeout(timer)
    if (--active === 0) db.goOffline()
  }
}

async function announce(db: Database, kind: string, id: string) {
  const item = await find(db, kind, id)
  if (!item || Date.now() - item.at > MAX_AGE) return
  const claim = await db.ref(`${PATHS.notified}/${kind}-${id}`).transaction(prev => (prev >= item.at ? undefined : item.at))
  if (!claim.committed) return

  const devices = (await db.ref(PATHS.devices).get()).val()
  const gone = await notifyPhones(devices, { title: item.title, body: item.body, channel: 'chat', tag: `${kind}-${id}`, data: { kind, id } })
  await Promise.all(gone.map(key => db.ref(`${PATHS.devices}/${key}`).remove()))
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const { kind, id } = JSON.parse((await request.text()).slice(0, 300))
    if (!['chat', 'comment'].includes(kind) || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return new Response(null, { status: 400 })
    await withDatabase(db => announce(db, kind, id))
  } catch (err) {
    console.error('notify:', err)
  }
  return done()
}
