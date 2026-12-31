// Attacks on Keys with a hostile server: npm run test:keys
import assert from 'node:assert/strict'
import test from 'node:test'
import * as c from '../src/lib/keys/crypto.js'
import { createSpace, openSpace } from '../src/lib/keys/space.js'
import { startComputer, startPhone } from '../src/lib/keys/pairing.js'
import * as kit from '../src/lib/keys/kit.js'
import { code, copy, enter, flip, quick, wayId } from './keys-test-kit.mjs'

test('phrase: accents, capitals and four-letter forms; unknown words rejected', () => {
  assert.equal(c.readPhrase('  ABACO  abdo Abeja '), 'ábaco abdomen abeja')
  assert.throws(() => c.readPhrase('ábaco xyzzy'), code('phrase-word'))
  assert.throws(() => c.readPhrase('abejorro'), code('phrase-word'))
  assert.equal(c.newPhrase(7).split(' ').length, 7)
})

test('quick: opens, reads, and the server sees no plaintext', async () => {
  const q = await quick()
  const { session } = await enter(q, q.server.record)
  assert.deepEqual(await session.read('a', q.server.items.a), { text: 'clave-uno' })
  const stored = JSON.stringify(q.server)
  for (const secret of ['Banco', 'Wifi', 'clave-uno', 'clave-dos', 'pc"']) assert.ok(!stored.includes(secret), secret)
})

test('any altered field is refused', async () => {
  const q = await quick()
  const edits = {
    manifest: r => { r.manifest = flip(r.manifest) },
    wrap: r => { r.slots[q.slot].wrap.box = flip(r.slots[q.slot].wrap.box) },
    epk: r => { r.slots[q.slot].wrap.epk = c.lockFromSecret(c.random(32)).lock.pub },
    gen: r => { r.gen++ },
    epoch: r => { r.epoch++ },
    sig: r => { r.sig = flip(r.sig) },
    slot: r => { r.slots.evil = copy(r.slots[q.slot]) },
    lock: r => { r.slots[q.slot].lock = c.lockFromSecret(c.random(32)).lock },
  }
  for (const [name, edit] of Object.entries(edits)) {
    const r = copy(q.server.record); edit(r)
    await assert.rejects(enter(q, r), code('tampered'), name)
  }
})

test('swapping or replaying items is refused', async () => {
  const q = await quick()
  const old = q.server.items.a
  await assert.rejects(q.session.read('a', q.server.items.b), code('tampered'))
  q.server.save(await q.session.put('a', { title: 'Banco' }, { text: 'nueva' }))
  await assert.rejects(q.session.read('a', old), code('tampered'))
  assert.equal((await q.session.read('a', q.server.items.a)).text, 'nueva')
})

test('an older version of the whole space is refused', async () => {
  const q = await quick()
  const old = copy(q.server.record)
  q.server.save(await q.session.remove('b'))
  await assert.rejects(enter(q, old, { seen: q.session.seen }), code('rollback'))
})

test('a fake space made by the server for my public lock is refused', async () => {
  const q = await quick()
  const fake = await createSpace({ space: 'quick', ways: [{ kind: 'lock', name: 'pc', owner: { lock: q.pc.lock } }] })
  const r = copy(fake.change.record)
  const slot = Object.keys(r.slots)[0]
  await assert.rejects(openSpace(r, { space: 'quick', slot, owner: q.pc, root: q.root }), code('tampered'))
  await assert.rejects(openSpace(r, { space: 'quick', slot, owner: q.pc }), code('unknown-space'))
  r.slots[slot].anchor = q.server.record.slots[q.slot].anchor
  await assert.rejects(openSpace(r, { space: 'quick', slot, owner: q.pc }), code('tampered'))
})

test('a removed device cannot open the next version', async () => {
  const q = await quick()
  const lost = c.lockFromSecret(c.random(32))
  q.server.save(await q.session.addWay({ kind: 'lock', name: 'lost', owner: lost }))
  const slot = wayId(q.session, 'lost')
  await openSpace(q.server.record, { space: 'quick', slot, owner: lost })
  const before = q.server.record.slots[slot]
  q.server.save(await q.session.removeWay(slot))
  await assert.rejects(openSpace(q.server.record, { space: 'quick', slot, owner: lost }), code('slot'))
  const r = copy(q.server.record); r.slots[slot] = before
  await assert.rejects(openSpace(r, { space: 'quick', slot, owner: lost, root: q.root }), code('tampered'))
})

test('weaker phrase settings are refused', () => {
  const kdf = c.newKdf()
  for (const bad of [{ m: 8 }, { t: 1 }, { m: 4096 }, { alg: 'pbkdf2' }, { salt: 'AA' }, { m: '128' }]) assert.throws(() => c.checkKdf({ ...kdf, ...bad }), code('weak-kdf'))
})

test('quick kit: needs the phrase and the paper code', async () => {
  const kdf = c.newKdf()
  const paper = await kit.newSecretKey()
  const phrase = c.newPhrase(5)
  const owner = await kit.quickOwner(phrase, paper, kdf)
  assert.equal((await kit.quickOwner(phrase.toUpperCase(), paper.toLowerCase().replaceAll('-', ' '), kdf)).lock.pub, owner.lock.pub)
  assert.notEqual((await kit.quickOwner(c.newPhrase(5), paper, kdf)).lock.pub, owner.lock.pub)
  assert.notEqual((await kit.quickOwner(phrase, await kit.newSecretKey(), kdf)).lock.pub, owner.lock.pub)
  const wrong = (paper[0] === '7' ? '8' : '7') + paper.slice(1)
  await assert.rejects(kit.quickOwner(phrase, wrong, kdf), code('code'))
})

test('pairing: works, and one wrong number ends it', async () => {
  const run = async type => {
    const pc = await startComputer('r1')
    const phone = await startPhone('r1', pc.offer)
    const { message, number } = await pc.reveal(phone.answer)
    await phone.check(message)
    return { pc, phone, grant: await phone.grant(type(number), { share: 'x' }) }
  }
  const { pc, grant } = await run(n => `${n.slice(0, 3)} ${n.slice(3)}`)
  assert.deepEqual(await pc.accept(grant), { share: 'x' })
  await assert.rejects(run(n => String((+n + 1) % 1e6).padStart(6, '0')), code('number'))
  await assert.rejects((await startComputer('r1')).accept(grant), code('tampered'))
})

test('pairing: a server that replaces the keys gets different numbers', async () => {
  let matches = 0
  for (let i = 0; i < 20; i++) {
    const pc = await startComputer('r')
    const evilPc = await startComputer('r')
    const phone = await startPhone('r', evilPc.offer)
    const evilPhone = await startPhone('r', pc.offer)
    const shown = await pc.reveal(evilPhone.answer)
    const evil = await evilPc.reveal(phone.answer)
    await phone.check(evil.message)
    if (await phone.grant(shown.number, {}).then(() => true, () => false)) matches++
  }
  assert.equal(matches, 0)
  const pc = await startComputer('r')
  const other = await startComputer('r')
  const phone = await startPhone('r', pc.offer)
  await assert.rejects(phone.check((await other.reveal(phone.answer)).message), code('tampered'))
})

test('a closed session gives nothing', async () => {
  const q = await quick()
  q.session.close()
  assert.ok(q.session.closed)
  await assert.rejects(q.session.read('a', q.server.items.a), code('closed'))
  assert.throws(() => q.session.list(), code('closed'))
})
