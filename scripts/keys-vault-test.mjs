// Attacks on the Vault of Keys, slow because of Argon2id: npm run test:keys
import assert from 'node:assert/strict'
import test from 'node:test'
import * as c from '../src/lib/keys/crypto.js'
import { openShare, openSpace } from '../src/lib/keys/space.js'
import * as kit from '../src/lib/keys/kit.js'
import { PHRASE, code, copy, vault } from './keys-test-kit.mjs'

test('vault: every factor is required', async () => {
  const v = await vault()
  const share = await openShare(v.server.record, v.slot, v.phone)
  const base = { space: 'vault', slot: v.slot, phrase: PHRASE, share, server: v.server.share }
  assert.equal((await (await openSpace(v.server.record, base)).session.read('a', v.server.items.a)).text, 'secreto')
  await assert.rejects(openSpace(v.server.record, { ...base, phrase: c.newPhrase(7) }), code('wrong'))
  await assert.rejects(openSpace(v.server.record, { ...base, server: c.b64(c.random(32)) }), code('wrong'))
  await assert.rejects(openSpace(v.server.record, { ...base, share: { ...share, share: c.b64(c.random(32)) } }), code('wrong'))
  await assert.rejects(openSpace(v.server.record, { ...base, share: null }), code('factor-missing'))
  await assert.rejects(openShare(v.server.record, v.slot, await c.lockFromP256()), code('tampered'))
})

test('vault: everything recorded in the last access does not open the next version', async () => {
  const v = await vault()
  const share = await openShare(v.server.record, v.slot, v.phone)
  const recorded = { space: 'vault', slot: v.slot, phrase: PHRASE, share, server: v.server.share }
  const old = copy(v.server.record)
  const first = await openSpace(v.server.record, recorded)
  v.server.save(await first.session.rotate(first.stretched))
  await assert.rejects(openSpace(v.server.record, recorded), code('rollback'))
  await assert.rejects(openSpace(v.server.record, { ...recorded, share: { ...share, epoch: v.server.record.epoch } }), code('wrong'))
  await assert.rejects(openShare(old, v.slot, v.phone, first.session.seen), code('rollback'))
  const fresh = await openShare(v.server.record, v.slot, v.phone, first.session.seen)
  await assert.rejects(openSpace(v.server.record, { ...recorded, share: fresh }), code('wrong'))
  await openSpace(v.server.record, { ...recorded, share: fresh, server: v.server.share })
})

test('vault: paper halves recover it, one half does not', async () => {
  const v = await vault()
  const owner = await kit.halvesOwner(v.halves.b, v.halves.a)
  const { session } = await openSpace(v.server.record, { space: 'vault', slot: v.kitSlot, owner })
  assert.equal((await session.read('a', v.server.items.a)).text, 'secreto')
  const half = await kit.halvesOwner(v.halves.a, (await kit.newHalves()).a)
  await assert.rejects(openSpace(v.server.record, { space: 'vault', slot: v.kitSlot, owner: half }), code('tampered'))
})

