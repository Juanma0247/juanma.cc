import type { APIRoute } from 'astro'
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app'
import { getDatabase, type Database } from 'firebase-admin/database'
import { getMessaging } from 'firebase-admin/messaging'
import { FIREBASE_CONFIG } from '../../lib/notes/config.js'
import { PATHS } from '../../lib/chat/config.js'
import { es } from '../../lib/chat/i18n.js'

export const prerender = false

// Push notification to the owner's phone when a visitor writes. The visitor's
// browser only says where to look: what is sent comes from the database, and
// each message is announced once, so calling this by hand achieves nothing.
const MAX_AGE = 10 * 60 * 1000
const GONE = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']
const TIMEOUT = 20 * 1000
const done = () => new Response(null, { status: 204 })

function admin() {
  const app = getApps()[0] ?? initializeApp({ credential: applicationDefault(), databaseURL: FIREBASE_CONFIG.databaseURL, projectId: FIREBASE_CONFIG.projectId })
  return { db: getDatabase(app), messaging: getMessaging(app) }
}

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
async function withAdmin(send: (services: ReturnType<typeof admin>) => Promise<void>) {
  const services = admin()
  let timer: NodeJS.Timeout | undefined
  if (active++ === 0) services.db.goOnline()
  try {
    await Promise.race([
      send(services),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT) }),
    ])
  } finally {
    clearTimeout(timer)
    if (--active === 0) services.db.goOffline()
  }
}

async function announce({ db, messaging }: ReturnType<typeof admin>, kind: string, id: string) {
  const item = await find(db, kind, id)
  if (!item || Date.now() - item.at > MAX_AGE) return
  const claim = await db.ref(`${PATHS.notified}/${kind}-${id}`).transaction(prev => (prev >= item.at ? undefined : item.at))
  if (!claim.committed) return

  const devices = Object.entries<{ token: string }>((await db.ref(PATHS.devices).get()).val() ?? {})
  if (!devices.length) return
  const res = await messaging.sendEachForMulticast({
    tokens: devices.map(([, d]) => d.token),
    notification: { title: item.title, body: item.body },
    data: { kind, id },
    android: { priority: 'high', notification: { channelId: 'chat', tag: `${kind}-${id}` } },
  })
  await Promise.all(res.responses.map((r, i) => {
    if (r.success) return null
    console.error('notify:', r.error?.code)
    return GONE.includes(r.error?.code ?? '') ? db.ref(`${PATHS.devices}/${devices[i][0]}`).remove() : null
  }))
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const { kind, id } = JSON.parse((await request.text()).slice(0, 300))
    if (!['chat', 'comment'].includes(kind) || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return new Response(null, { status: 400 })
    await withAdmin(services => announce(services, kind, id))
  } catch (err) {
    console.error('notify:', err)
  }
  return done()
}
