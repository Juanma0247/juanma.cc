// Shared by keys-attack-test.mjs and keys-vault-test.mjs. Made-up data only.
import assert from 'node:assert/strict'
import * as c from '../src/lib/keys/crypto.js'
import { createSpace, openSpace } from '../src/lib/keys/space.js'
import * as kit from '../src/lib/keys/kit.js'

await c.ready()
export const code = want => err => { assert.equal(err.code, want, `${err.code ?? err.stack}`); return true }
export const copy = v => JSON.parse(JSON.stringify(v))
export const flip = s => { const i = s.length >> 1; return s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1) }
// The signing key of a phone, as KeysPlugin.java keeps it.
export async function chipSigner() {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return {
    pub: c.b64(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey))),
    sign: async bytes => c.b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, bytes))),
  }
}
export const wayId = (session, name) => session.devices().find(d => d.name === name).id

export class Server {
  constructor({ record, items, server }) { this.record = copy(record); this.items = { ...items }; this.share = server }
  save({ change, accept }) {
    assert.equal(change.after, this.record.gen, 'conflict')
    this.record = copy(change.record)
    for (const [id, v] of Object.entries(change.items)) { if (v === null) delete this.items[id]; else this.items[id] = v }
    if (change.server) this.share = change.server
    accept()
  }
}

export async function quick() {
  const pc = c.lockFromSecret(c.random(32))
  const made = await createSpace({ space: 'quick', ways: [{ kind: 'lock', name: 'pc', owner: pc }] })
  const server = new Server(made.change)
  const { session } = made
  server.save(await session.put('a', { title: 'Banco' }, { text: 'clave-uno' }))
  server.save(await session.put('b', { title: 'Wifi' }, { text: 'clave-dos' }))
  return { pc, server, session, root: made.root, slot: wayId(session, 'pc') }
}
export const enter = (q, record, extra = {}) => openSpace(record, { space: 'quick', slot: q.slot, owner: q.pc, root: q.root, ...extra })

export const PHRASE = c.newPhrase(7)
export async function vault() {
  const phone = await c.lockFromP256()
  const halves = await kit.newHalves()
  const made = await createSpace({ space: 'vault', phrase: PHRASE, ways: [{ kind: 'gate', name: 'phone', owner: phone }, { kind: 'lock', name: 'kit', owner: halves.owner }] })
  const server = new Server(made.change)
  server.save(await made.session.put('a', { title: 'Correo' }, { text: 'secreto' }))
  return { phone, halves, server, session: made.session, slot: wayId(made.session, 'phone'), kitSlot: wayId(made.session, 'kit') }
}
