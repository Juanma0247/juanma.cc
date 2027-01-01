// Security rules of Keys against the Realtime Database emulator: npm run test:keys-rules
import { readFileSync } from 'node:fs'
import { ALLOWED_EMAILS } from '../src/lib/notes/config.js'

const [GMAIL, UNIVERSITY] = ALLOWED_EMAILS
const NS = 'demo-keys'
const BASE = 'http://127.0.0.1:9411'
await fetch(`${BASE}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: readFileSync('database.rules.json', 'utf8') })
  .then(async r => { if (!r.ok) throw new Error(await r.text()) })

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
const iat = Math.floor(Date.now() / 1000)
const token = (email, email_verified = true) => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'u', user_id: 'u', iat, exp: iat + 3600, auth_time: iat, aud: NS, iss: `https://securetoken.google.com/${NS}`, email, email_verified })}.`
const OWNER = token(GMAIL)
const call = async (method, path, auth, body) => (await fetch(`${BASE}/${path}.json?${new URLSearchParams({ ns: NS, ...(auth ? { auth } : {}) })}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })).ok

let failed = 0
async function check(label, expected, promise) {
  const got = await promise
  if (got !== expected) failed++
  console.log(`${got === expected ? 'ok  ' : 'FAIL'} ${label}`)
}
const record = gen => ({ v: 1, space: 'quick', gen, epoch: 1, slots: { a: { kind: 'lock' } }, manifest: 'x', sig: 'y' })
const ID = 'AAAAAAAAAAAAAAAA'
const save = (auth, gen, items = {}) => call('PATCH', 'keys/quick', auth, { record: record(gen), ...items })
const ITEM = `items/${ID}`

await check('the university account cannot create it', false, save(token(UNIVERSITY), 1))
await check('an unverified Gmail cannot create it', false, save(token(GMAIL, false), 1))
await check('no session cannot create it', false, save(null, 1))
await check('it starts at version 1', false, save(OWNER, 7))
await check('the owner creates it', true, save(OWNER, 1))
await check('the same version cannot be written twice', false, save(OWNER, 1))
await check('the next version with an entry', true, save(OWNER, 2, { [ITEM]: 'c' }))
await check('no version can be skipped', false, save(OWNER, 4))
await check('an entry cannot change alone', false, call('PUT', `keys/quick/${ITEM}`, OWNER, 'z'))
await check('an entry cannot be deleted alone', false, call('DELETE', `keys/quick/${ITEM}`, OWNER))
await check('an entry with a strange name', false, save(OWNER, 3, { 'items/x': 'c' }))
await check('an entry that is not text', false, save(OWNER, 3, { [ITEM]: { a: 1 } }))
await check('everything cannot be deleted at once', false, call('DELETE', 'keys/quick', OWNER))
await check('the record cannot be deleted', false, call('DELETE', 'keys/quick/record', OWNER))
await check('deleting an entry with its version', true, save(OWNER, 3, { [ITEM]: null }))
await check('the owner reads', true, call('GET', 'keys/quick', OWNER))
await check('the university account does not read', false, call('GET', 'keys/quick', token(UNIVERSITY)))
await check('no session does not read', false, call('GET', 'keys/quick', null))
await check('nobody reads outside the Llavero', false, call('GET', 'keys', OWNER))
await check('nobody reads the Vault, only its server', false, call('GET', 'keys/vault', OWNER))
await check('nobody writes outside the Llavero', false, call('PUT', 'keys/vault', OWNER, { a: 1 }))
if (failed) { console.error(`${failed} failed`); process.exit(1) }
