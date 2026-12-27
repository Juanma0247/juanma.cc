// Security rules of the comments and the private chat (database.rules.json),
// against the Realtime Database emulator: npm run test:chat
import { readFileSync } from 'node:fs'

const NS = 'demo-chat'
const BASE = 'http://127.0.0.1:9411'
await fetch(`${BASE}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: readFileSync('database.rules.json', 'utf8') })
  .then(async r => { if (!r.ok) throw new Error(await r.text()) })

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
function token(uid, claims = {}) {
  const iat = Math.floor(Date.now() / 1000)
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, iat, exp: iat + 3600, auth_time: iat, aud: NS, iss: `https://securetoken.google.com/${NS}`, ...claims })}.`
}
const OWNER = token('owner', { email: 'juanmanueldiazgomez247@gmail.com', email_verified: true, name: 'Juan' })
const google = (uid, name = 'Ana') => token(uid, { email: `${uid}@x.com`, email_verified: true, name })
const NOW = { '.sv': 'timestamp' }

async function call(method, path, auth, body) {
  const q = new URLSearchParams({ ns: NS })
  if (auth && auth !== 'admin') q.set('auth', auth)
  const res = await fetch(`${BASE}/${path}.json?${q}`, { method, headers: auth === 'admin' ? { Authorization: 'Bearer owner' } : {}, body: body === undefined ? undefined : JSON.stringify(body) })
  return res.ok
}
const patch = (auth, body) => call('PATCH', '', auth, body)
const read = (auth, path) => call('GET', path, auth)

let failed = 0
async function check(label, expected, promise) {
  const got = await promise
  if (got !== expected) failed++
  console.log(`${got === expected ? 'ok  ' : 'FAIL'} ${label}`)
}

let n = 0
function comment(uid, box, fields = {}, extra = {}) {
  const id = `c${n++}`
  return { id, body: { [`comments/${box}/${id}`]: { kind: 'anon', text: 'hola', at: NOW, ...fields }, [`comments/authors/${id}`]: uid, [`comments/limits/${uid}`]: NOW, ...extra } }
}

await check('no session cannot comment', false, patch(null, comment('x', 'pending').body))
const first = comment('v1', 'pending')
await check('anonymous comment waits for review', true, patch(token('v1'), first.body))
await check('its author reads it', true, read(token('v1'), `comments/pending/${first.id}`))
await check('nobody else reads it', false, read(token('v2'), `comments/pending/${first.id}`))
await check('second comment within 15 s is refused', false, patch(token('v1'), comment('v1', 'pending').body))
await check('anonymous cannot publish directly', false, patch(token('v3'), comment('v3', 'public').body))
await check('cannot pose as the owner', false, patch(token('v4'), comment('v4', 'pending', { kind: 'owner', name: 'Juanma' }).body))
await check('cannot pose as a verified name', false, patch(token('v5'), comment('v5', 'public', { kind: 'google', name: 'Ana' }).body))
await check('Google cannot use another name', false, patch(google('g1'), comment('g1', 'public', { kind: 'google', name: 'Juanma' }).body))
const pub = comment('g1', 'public', { kind: 'google', name: 'Ana' })
await check('Google comment is published', true, patch(google('g1'), pub.body))
await check('everyone reads the public list', true, read(null, 'comments/public'))
await check('authors are private', false, read(google('g1'), 'comments/authors'))
await check('cannot claim someone else\'s comment', false, patch(token('v6'), { [`comments/authors/${pub.id}`]: 'v6' }))
await check('cannot delete someone else\'s comment', false, patch(token('v6'), { [`comments/public/${pub.id}`]: null }))
await check('cannot edit a published comment', false, patch(google('g1'), { [`comments/public/${pub.id}/text`]: 'otro' }))
const reply = comment('v7', 'pending', { parent: pub.id })
await check('reply to a public comment', true, patch(token('v7'), reply.body))
await check('reply to nothing is refused', false, patch(token('v8'), comment('v8', 'pending', { parent: 'nope' }).body))
await check('too long is refused', false, patch(token('v9'), comment('v9', 'pending', { text: 'a'.repeat(3001) }).body))
await check('unknown fields are refused', false, patch(token('v9'), comment('v9', 'pending', { html: 'x' }).body))
await check('false date is refused', false, patch(token('v9'), comment('v9', 'pending', { at: 5 }).body))
await check('owner approves', true, patch(OWNER, { [`comments/public/${reply.id}`]: { kind: 'anon', text: 'hola', at: 1700000000000, parent: pub.id }, [`comments/pending/${reply.id}`]: null }))
await check('no replies to replies', false, patch(token('v8'), comment('v8', 'pending', { parent: reply.id }).body))
const own = `o${n++}`
await check('owner replies', true, patch(OWNER, { [`comments/public/${own}`]: { kind: 'owner', name: 'Juanma', text: 'gracias', at: NOW, parent: pub.id } }))
await check('nobody claims the owner\'s reply', false, patch(token('v6'), { [`comments/authors/${own}`]: 'v6' }))
await check('author deletes their comment', true, patch(google('g1'), { [`comments/public/${pub.id}`]: null, [`comments/authors/${pub.id}`]: null }))
await check('visitor cannot change moderation', false, patch(google('g1'), { 'comments/config/moderation': 'none' }))
await check('owner sets full moderation', true, patch(OWNER, { 'comments/config/moderation': 'all' }))
await check('then Google also waits', false, patch(google('g2'), comment('g2', 'public', { kind: 'google', name: 'Ana' }).body))

const send = (uid, id, fields = {}, thread = {}) => ({
  [`chat/messages/${uid}/${id}`]: { from: 'visitor', text: 'hola', at: NOW, ...fields },
  ...Object.fromEntries(Object.entries({ kind: 'anon', name: null, last: NOW, sent: NOW, lastText: 'hola', lastFrom: 'visitor', visitorSeen: NOW, ...thread }).map(([k, v]) => [`chat/threads/${uid}/${k}`, v])),
})
await check('visitor opens a chat', true, patch(token('v1'), send('v1', 'm1', {}, { created: NOW })))
await check('and reads it', true, read(token('v1'), 'chat/messages/v1'))
await check('other visitors do not', false, read(token('v2'), 'chat/messages/v1'))
await check('nor its header', false, read(token('v2'), 'chat/threads/v1'))
await check('nor the list of chats', false, read(google('g1'), 'chat/threads'))
await check('cannot write in another chat', false, patch(token('v2'), send('v1', 'm2')))
await check('burst is refused', false, patch(token('v1'), send('v1', 'm3')))
await new Promise(r => setTimeout(r, 1100))
await check('cannot write as the owner', false, patch(token('v1'), send('v1', 'm4', { from: 'owner' })))
await check('cannot mark it as read by the owner', false, patch(token('v1'), { 'chat/threads/v1/ownerSeen': 5 }))
await check('cannot fake an email', false, patch(token('v1'), { 'chat/threads/v1/email': 'a@b.c' }))
await check('cannot fake a Google name', false, patch(token('v1'), { 'chat/threads/v1/kind': 'google', 'chat/threads/v1/name': 'Ana' }))
await check('owner answers', true, patch(OWNER, { 'chat/messages/v1/o1': { from: 'owner', text: 'hola', at: NOW }, 'chat/threads/v1/last': NOW, 'chat/threads/v1/lastText': 'hola', 'chat/threads/v1/lastFrom': 'owner', 'chat/threads/v1/ownerSeen': NOW }))
await check('owner reads every chat', true, read(OWNER, 'chat'))
await check('visitor continues', true, patch(token('v1'), send('v1', 'm5')))
await check('Google visitor with name and email', true, patch(google('g3'), send('g3', 'm1', {}, { kind: 'google', name: 'Ana', email: 'g3@x.com', created: NOW })))
await check('owner blocks', true, patch(OWNER, { 'chat/blocked/v1': NOW }))
await new Promise(r => setTimeout(r, 1100))
await check('blocked cannot chat', false, patch(token('v1'), send('v1', 'm6')))
await check('blocked cannot comment', false, patch(token('v1'), comment('v1', 'pending').body))
await check('visitor cannot unblock', false, patch(token('v1'), { 'chat/blocked/v1': null }))
await check('visitor deletes their chat', true, patch(google('g3'), { 'chat/messages/g3': null, 'chat/threads/g3': null }))
await check('the rest of the database stays closed', false, read(token('v1'), 'notes'))

console.log(failed ? `\n${failed} failed` : '\nall rules hold')
process.exit(failed ? 1 : 0)
