// Many requests at once over the real database (emulator) and the real
// src/lib/server/database.ts: no limit can be passed by asking in parallel.
//   npm run test:keys-rules
import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import * as c from '../src/lib/keys/crypto.js'
import { createVaultServer } from '../src/lib/keys/vault-server.js'
import { FIREBASE_CONFIG } from '../src/lib/notes/config.js'

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST
assert.ok(HOST, 'only against the emulator')
mock.module('firebase-admin/app', { namedExports: { applicationDefault: () => ({ getAccessToken: async () => ({ access_token: 'owner', expires_in: 3600 }) }) } })
const real = fetch
globalThis.fetch = (url, init) => {
  assert.ok(url.startsWith(FIREBASE_CONFIG.databaseURL), url)
  return real(`http://${HOST}${url.slice(FIREBASE_CONFIG.databaseURL.length)}?ns=demo-keys-default-rtdb`, init)
}
const { database } = await import('../src/lib/server/database.ts')
await c.ready()

const OWNER = 'duena@example.com'
const mails = []
const store = database('race')
const handle = createVaultServer({ store, owner: OWNER, mail: async m => { mails.push(m) }, push: async () => {} })
const all = async list => (await Promise.allSettled(list)).map(r => (r.status === 'fulfilled' ? 'ok' : r.reason.code ?? r.reason.message))
const count = (got, what) => got.filter(g => g === what).length
const enter = (mail, code) => handle({ op: 'enter', id: c.b64(c.random(16)), mail, code, name: 'x', offer: { commit: c.b64(c.random(32)) } })

test('twelve tries at once of the code of the mail count as five', async () => {
  const { id } = await handle({ op: 'code', email: OWNER })
  const good = mails.at(-1).code
  await all(Array.from({ length: 12 }, (_, i) => enter(id, String(i).padStart(8, '0'))))
  const { tries } = await store.get('code')
  assert.ok(tries <= 5, `${tries}`)
  for (let i = tries; i < 5; i++) await all([enter(id, '00000000')])
  assert.deepEqual(await all([enter(id, good)]), ['code-wrong'])
})

test('a right code used by several at once lets one in', async () => {
  const { id } = await handle({ op: 'code', email: OWNER })
  const good = mails.at(-1).code
  assert.equal(count(await all(Array.from({ length: 6 }, () => enter(id, good))), 'ok'), 1)
})

test('the mails of an hour cannot be passed by asking at once', async () => {
  await all(Array.from({ length: 7 }, () => handle({ op: 'code', email: OWNER })))
  await all(Array.from({ length: 7 }, () => handle({ op: 'code', email: OWNER })))
  assert.ok(mails.length <= 6, `${mails.length}`)
})

test('of several writes of the same version only one stays', async () => {
  await store.update('n', () => ({ gen: 1 }))
  const got = await Promise.all(Array.from({ length: 6 }, (_, i) => store.update('n', cur => (cur.gen === 1 ? { gen: 2, by: i } : undefined))))
  assert.equal(got.filter(Boolean).length, 1)
})
