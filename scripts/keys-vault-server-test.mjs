// The Vault end to end: a computer, a phone and the real server code over a
// database in memory, with the attacks it must resist. Made-up data only.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as c from '../src/lib/keys/crypto.js'
import * as kit from '../src/lib/keys/kit.js'
import { createSpace, openShare, openSpace, proveShare } from '../src/lib/keys/space.js'
import { createVaultServer, WAIT, grantDigest, phoneDigest } from '../src/lib/keys/vault-server.js'
import { Vault } from '../src/lib/keys/vault.js'
import { MemoryStore } from './keys-memory-store.mjs'
import { PHRASE, chipSigner, code, copy } from './keys-test-kit.mjs'

const OWNER = 'duena@example.com'

function world() {
  const store = new MemoryStore()
  const w = { store, mails: [], pushes: [], clock: 1e12, user: { recent: true } }
  const now = () => w.clock
  w.handle = createVaultServer({ store, owner: OWNER, now, mail: async m => { w.mails.push(m) }, push: async p => { w.pushes.push(p) } })
  // Everything crosses as text, like in the network.
  w.api = user => async (op, body) => {
    try { return copy(await w.handle(copy({ ...body, op }), user())) } catch (err) { throw err.code ? new c.KeysError(err.code) : err }
  }
  const memory = () => { const m = new Map(); return { map: m, get: async k => m.get(k) ?? null, set: async (k, v) => { m.set(k, copy(v)) }, del: async k => { m.delete(k) } } }
  w.phone = () => {
    const chip = new Map()
    const dev = {
      map: chip,
      async create() {
        const o = await c.lockFromP256()
        const sign = await chipSigner()
        chip.set(o.lock.pub, o).set(sign.pub, sign)
        return { state: { pub: o.lock.pub, sign: sign.pub }, owner: o, pub: sign.pub }
      },
      open: async s => chip.get(s.pub),
      sign: async (s, bytes) => chip.get(s.sign).sign(bytes),
      remove: async s => { chip.delete(s.pub); chip.delete(s.sign) },
    }
    return new Vault({ api: w.api(() => w.user), local: memory(), account: { signed: () => true, again: async () => { w.user = { recent: true } } }, phone: dev, name: 'Teléfono', every: 20, now })
  }
  w.pc = ({ signed = true } = {}) => {
    const keys = c.newSigner()
    return new Vault({ api: w.api(() => (signed ? { recent: false } : null)), local: memory(), account: { signed: () => signed }, reader: { create: async () => ({ state: { id: 'x' }, pub: keys.pub }), open: async () => keys.seed }, name: 'Chrome de prueba', every: 20, now })
  }
  return w
}

const halves = await kit.newHalves()
async function born() {
  const w = world()
  const phone = w.phone()
  await phone.start()
  assert.equal(phone.status, 'new')
  await phone.create({ phrase: PHRASE, halves })
  const id = await phone.put(null, { title: 'Banco' }, { fields: [], note: 'secreto' })
  phone.lock()
  return { ...w, w, phone, id }
}
const codeOf = w => w.mails.findLast(m => m.kind === 'code').code
async function approve(w, phone, pc, { typed = null } = {}) {
  let ask = null
  for (let i = 0; i < 100 && !ask; i++) { ask = (await phone.pending()).ask; await new Promise(r => setTimeout(r, 20)) }
  const grant = await phone.approve(ask)
  for (let i = 0; i < 200 && !pc.number; i++) await new Promise(r => setTimeout(r, 20))
  await grant(typed ?? pc.number)
}
async function borrowed(w, phone, pc, phrase = PHRASE) {
  await pc.sendCode(OWNER, 'es')
  await Promise.all([pc.open({ phrase, code: codeOf(w) }), approve(w, phone, pc)])
}

test('phone: creates, closes and opens again with everything renewed', async () => {
  const { w, phone, id, store } = await born()
  const before = copy(store.tree.space)
  await phone.start()
  assert.equal(phone.status, 'phrase')
  await phone.open({ phrase: PHRASE })
  assert.equal((await phone.read(id)).note, 'secreto')
  assert.notEqual(before.server, store.tree.space.server)
  assert.equal(JSON.parse(store.tree.space.record).epoch, JSON.parse(before.record).epoch + 1)
  const all = JSON.stringify(store.tree)
  for (const s of ['Banco', 'secreto', PHRASE]) assert.ok(!all.includes(s))
  w.user = { recent: false }
  phone.lock()
  await assert.rejects(w.handle({ op: 'phone', id: c.b64(c.random(16)), name: 'x' }, { recent: false }), code('recent'))
  await phone.open({ phrase: PHRASE })
  assert.equal(phone.status, 'open')
})

test('borrowed computer: code, number and phone; read only, and it can be registered', async () => {
  const { w, phone, id, store } = await born()
  const pc = w.pc({ signed: false })
  await pc.start()
  assert.equal(pc.status, 'mail')
  await borrowed(w, phone, pc)
  assert.equal((await pc.read(id)).note, 'secreto')
  assert.equal(pc.readOnly, true)
  await assert.rejects(pc.put(null, { title: 'x' }, {}), code('read-only'))
  assert.equal((await phone.pending()).open.n, 1)
  assert.deepEqual(w.pushes.map(p => p.kind), ['ask', 'open'])
  assert.equal(pc.canRegister, false)
  await phone.refuse((await phone.pending()).open.id)
  await assert.rejects(pc.read(id), code('ended'))
  assert.equal(pc.status === 'open', false)

  const mine = w.pc()
  await mine.start()
  await borrowed(w, phone, mine)
  await mine.register()
  assert.equal(w.pushes.at(-1).kind, 'register')
  assert.equal(mine.canRegister, false)
  await assert.rejects(mine.put(id, { title: 'Banco' }, {}), code('read-only'))
  mine.lock()
  await new Promise(r => setTimeout(r, 30))
  await Promise.all([mine.open({ phrase: PHRASE }), approve(w, phone, mine)])
  await assert.rejects(mine.changePhrase(c.newPhrase(7)), code('phone-only'))
  await mine.put(id, { title: 'Banco' }, { fields: [], note: 'otro' })
  mine.lock()
  await new Promise(r => setTimeout(r, 30))
  assert.equal(mine.status, 'phrase')
  await Promise.all([mine.open({ phrase: PHRASE }), approve(w, phone, mine)])
  assert.equal((await mine.read(id)).note, 'otro')
  const list = await mine.devices()
  assert.equal(list.length, 3)
  await mine.retire(list.find(d => !d.fixed).id)
  mine.lock()
  await new Promise(r => setTimeout(r, 30))
  assert.equal(mine.status, 'mail')
  assert.ok(!JSON.stringify(store.tree).includes('otro'))
})

test('a wrong number ends the request without giving anything', async () => {
  const { w, phone } = await born()
  const pc = w.pc({ signed: false })
  await pc.start()
  await pc.sendCode(OWNER, 'es')
  const opening = assert.rejects(pc.open({ phrase: PHRASE, code: codeOf(w) }), code('ended'))
  await assert.rejects(approve(w, phone, pc, { typed: 'x' }), code('number'))
  await opening
  assert.equal(pc.status === 'open', false)
})

test('a mistyped phrase is asked again without another approval', async () => {
  const { w, phone } = await born()
  const pc = w.pc({ signed: false })
  await pc.start()
  await pc.sendCode(OWNER, 'es')
  await Promise.all([assert.rejects(pc.open({ phrase: c.newPhrase(7), code: codeOf(w) }), code('wrong')), approve(w, phone, pc)])
  assert.equal(pc.status, 'again')
  await pc.retry(PHRASE)
  assert.equal(pc.status, 'open')
})

test('the code of the mail: address, tries, one use, expiry and limit', async () => {
  const { w } = await born()
  const enter = (mail, given, extra = {}) => w.handle({ op: 'enter', id: c.b64(c.random(16)), mail, code: given, name: 'x', offer: { commit: c.b64(c.random(32)) }, ...extra })
  const other = await w.handle({ op: 'code', email: 'otra@example.com' })
  assert.ok(other.id)
  assert.equal(w.mails.length, 0)
  await assert.rejects(enter(other.id, '00000000'), code('code-wrong'))
  let { id } = await w.handle({ op: 'code', email: OWNER })
  const good = codeOf(w)
  const bad = good.replace(/./g, d => (d === '9' ? '0' : +d + 1))
  for (let i = 0; i < 5; i++) await assert.rejects(enter(id, bad), code('code-wrong'))
  await assert.rejects(enter(id, good), code('code-wrong'));
  ({ id } = await w.handle({ op: 'code', email: OWNER }))
  w.clock += 11 * 60000
  await assert.rejects(enter(id, codeOf(w)), code('code-wrong'));
  ({ id } = await w.handle({ op: 'code', email: OWNER }))
  await enter(id, codeOf(w))
  await assert.rejects(enter(id, codeOf(w)), code('code-wrong'))
  for (let i = 0; i < 3; i++) await w.handle({ op: 'code', email: OWNER })
  await assert.rejects(w.handle({ op: 'code', email: OWNER }), code('limit'))
  assert.ok(!JSON.stringify(w.store.tree).includes(codeOf(w)))
})

test('without being identified the server gives nothing', async () => {
  const { w } = await born()
  const id = c.b64(c.random(16))
  for (const op of ['state', 'create', 'ask', 'phone', 'pending', 'answer', 'look', 'grant', 'refuse']) await assert.rejects(w.handle({ op, id }, null), code('account'))
  for (const op of ['poll', 'reveal', 'release', 'opened', 'save', 'item', 'all', 'devices', 'retire', 'close']) await assert.rejects(w.handle({ op, id, token: c.b64(c.random(32)) }, { recent: true }), code('ended'))
  for (const op of ['constructor', '__proto__', 'toString', undefined]) await assert.rejects(w.handle({ op }, { recent: true }), code('format'))
  await assert.rejects(w.handle({ op: 'create', id, name: 'x', server: c.b64(c.random(32)), record: {} }, { recent: true }), code('format'))
  await assert.rejects(w.handle({ op: 'answer', id: '../space', answer: {} }, { recent: true }), code('format'))
  // The account alone, without the fingerprint of a registered computer.
  await assert.rejects(w.handle({ op: 'ask', id, device: 'A'.repeat(16), at: w.clock, sig: 'x', name: 'x', offer: { commit: c.b64(c.random(32)) } }, { recent: true }), code('retired'))
})

test('the account and the mail do not get the share of the server without the phone', async () => {
  const { w, phone } = await born()
  const id = c.b64(c.random(16))
  const record = JSON.parse(w.store.tree.space.record)
  await assert.rejects(w.handle({ op: 'phone', id, name: 'intruso' }, { recent: true }), code('clock'))
  const other = await chipSigner()
  await assert.rejects(w.handle({ op: 'phone', id, name: 'intruso', at: w.clock, sig: await other.sign(await phoneDigest(id, w.clock)) }, { recent: true }), code('replaced'))
  const { token } = await w.handle({ op: 'phone', id, name: 'intruso', paper: true }, { recent: true })
  assert.ok(!JSON.stringify(record).includes(w.store.tree.space.server))
  await assert.rejects(w.handle({ op: 'release', id, token, proof: c.b64(c.random(32)) }), code('ended'))
  for (const answer of [undefined, 'x', c.b64(c.random(32))]) await assert.rejects(w.handle({ op: 'opened', id, token, answer }), code('denied'))
  await assert.rejects(w.handle({ op: 'item', id, token, item: Object.keys(w.store.tree.space.items)[0] }), code('ended'))
  // Nor with the share of a previous opening.
  const old = { ...await openShare(record, phone.me.slot, phone.phone.map.get(phone.me.dev.pub)) }
  await phone.start()
  await phone.open({ phrase: PHRASE })
  phone.lock()
  const next = c.b64(c.random(16))
  const again = await w.handle({ op: 'phone', id: next, name: 'x', at: w.clock, sig: await phone.phone.sign(phone.me.dev, await phoneDigest(next, w.clock)) }, { recent: true })
  await assert.rejects(w.handle({ op: 'release', id: next, token: again.token, proof: await proveShare(old, next) }), code('denied'))
})

test('only who opened the space can write, and never an old or foreign version', async () => {
  const { w, phone, store } = await born()
  await phone.start()
  const old = copy(store.tree.space.record)
  await phone.open({ phrase: PHRASE })
  const [id] = Object.entries(store.tree.requests).find(([, r]) => r.state === 'open')
  const session = { id, token: 'A'.repeat(43) }
  await assert.rejects(w.handle({ op: 'save', ...session, record: JSON.parse(old) }), code('ended'))
  // With the session stolen but without having opened it.
  const token = c.b64(c.random(32))
  store.tree.requests[id].token = c.b64(await c.hash('token', token))
  const foreign = await createSpace({ space: 'vault', phrase: PHRASE, ways: [{ kind: 'gate', name: 'x', owner: await c.lockFromP256() }] })
  const now = JSON.parse(store.tree.space.record)
  await assert.rejects(w.handle({ op: 'save', id, token, record: { ...foreign.change.record, gen: now.gen + 1, epoch: now.epoch } }), code('tampered'))
  await assert.rejects(w.handle({ op: 'save', id, token, record: { ...now, gen: now.gen + 1 } }), code('tampered'))
  await assert.rejects(w.handle({ op: 'save', id, token, record: now }), code('conflict'))
  await assert.rejects(w.handle({ op: 'save', id, token, record: JSON.parse(old) }), code('conflict'))
  await assert.rejects(w.handle({ op: 'create', id: c.b64(c.random(16)), name: 'x', ...foreign.change, root: foreign.root, phone: (await chipSigner()).pub }, { recent: true }), code('exists'))
})

test('a server that changes the key of the phone is noticed by the number', async () => {
  const { w, phone } = await born()
  const pc = w.pc({ signed: false })
  const real = pc.api
  const evil = await c.lockFromP256()
  pc.api = async (op, body) => { const out = await real(op, body); if (out.answer) out.answer.lock = evil.lock; return out }
  await pc.start()
  await pc.sendCode(OWNER, 'es')
  const opening = assert.rejects(pc.open({ phrase: PHRASE, code: codeOf(w) }))
  await assert.rejects(approve(w, phone, pc), code('number'))
  await opening
})

test('an old version given to the phone is refused', async () => {
  const { w, phone, store } = await born()
  const old = copy(store.tree.space)
  await phone.start()
  await phone.open({ phrase: PHRASE })
  phone.lock()
  store.tree.space = old
  await phone.start()
  await assert.rejects(phone.open({ phrase: PHRASE }), code('rollback'))
})

test('paper: reads on a computer, and brings in a new phone and phrase', async () => {
  const { w, phone, id } = await born()
  const pc = w.pc({ signed: false })
  await pc.start()
  await pc.sendCode(OWNER, 'es')
  const wrong = { a: halves.a, b: (await kit.newHalves()).b }
  await assert.rejects(pc.open({ halves: wrong, code: codeOf(w) }), code('halves'))
  await pc.sendCode(OWNER, 'es')
  await pc.open({ halves, code: codeOf(w) })
  assert.equal((await pc.read(id)).note, 'secreto')
  assert.equal(pc.readOnly, true)
  assert.equal(w.pushes.at(-1).kind, 'paper')
  assert.equal(w.mails.at(-1).kind, 'paper')
  pc.lock()

  const fresh = w.phone()
  await fresh.start()
  assert.equal(fresh.status, 'recover')
  await fresh.open({ halves })
  const phrase = c.newPhrase(7)
  await fresh.takeOver(phrase)
  assert.equal((await fresh.read(id)).note, 'secreto')
  const papers = await kit.newHalves()
  await assert.rejects(fresh.changePaper(c.newPhrase(7), papers), code('wrong'))
  await fresh.changePaper(phrase, papers)
  const last = c.newPhrase(7)
  await fresh.changePhrase(last)
  await assert.rejects(fresh.checkPhrase(phrase), code('wrong'))
  const saved = await fresh.backup()
  assert.ok(!saved.includes('Banco'))
  await fresh.remove(id)
  await assert.rejects(fresh.restore(saved, { a: halves.a, b: halves.b }), code('halves'))
  assert.equal(await fresh.restore(saved, papers), 1)
  assert.equal((await fresh.read(id)).note, 'secreto')
  fresh.lock()
  await phone.start()
  await assert.rejects(phone.open({ phrase: PHRASE }), code('replaced'))
  await fresh.start()
  await fresh.open({ phrase: last })
  assert.equal(fresh.status, 'open')
})

test('requests expire, and a new session ends the previous one', async () => {
  const { w, phone } = await born()
  const pc = w.pc({ signed: false })
  await pc.start()
  await borrowed(w, phone, pc)
  const open = (await phone.pending()).open.id
  w.clock += 31 * 60000
  assert.equal((await phone.pending()).open, null)
  await assert.rejects(pc.read((await pc.list())[0].id), code('ended'))
  assert.ok(open && WAIT < 31 * 60000)
  const second = w.pc({ signed: false })
  await second.start()
  await borrowed(w, phone, second)
  const third = w.pc({ signed: false })
  await third.start()
  await borrowed(w, phone, third)
  await assert.rejects(second.read(second.list()[0].id), code('ended'))
})

// ---------- someone who recorded a whole opening in an infected computer ----------
// It has the phrase, the share of the phone, the one of the server, every key
// of the space and the signing key inside it. `evil` is that computer.
async function infected() {
  const b = await born()
  const { w, phone } = b
  const { id: mail } = await w.handle({ op: 'code', email: OWNER })
  const id = c.b64(c.random(16))
  const { token } = await w.handle({ op: 'enter', id, mail, code: codeOf(w), name: 'x', offer: { commit: c.b64(c.random(32)) } })
  await w.handle({ op: 'answer', id, answer: {} }, w.user)
  await w.handle({ op: 'reveal', id, token, reveal: {} })
  const grant = { epk: 'x', box: 'x' }
  const at = w.clock
  await w.handle({ op: 'grant', id, grant, at, sig: await phone.phone.sign(phone.me.dev, await phoneDigest(id, at, await grantDigest(grant))) }, w.user)
  const share = await openShare(JSON.parse(w.store.tree.space.record), phone.me.slot, phone.phone.map.get(phone.me.dev.pub))
  const got = await w.handle({ op: 'release', id, token, proof: await proveShare(share, id) })
  const { session, stretched } = await openSpace(got.record, { space: 'vault', slot: phone.me.slot, phrase: PHRASE, share, server: got.server })
  return { ...b, id, token, item: b.id, session, stretched, share }
}
const renewed = async (w, edit) => { const { record, items, server, doors } = edit.change; return { ...w, op: 'save', record, items, server, doors } }

test('infected borrowed computer: writes nothing, not even the renewal nor its own paper', async () => {
  const { w, id, token, session, stretched, store } = await infected()
  const before = copy(store.tree.space)
  const evil = await kit.newHalves()
  const old = session.devices().find(d => d.kind === 'lock').id
  const swap = await session.addWay({ kind: 'lock', name: 'kit', owner: evil.owner }, stretched, old)
  const attempts = [swap, await session.rotate(stretched), await session.remove(session.list()[0].id)]
  for (const edit of attempts) await assert.rejects(w.handle(await renewed({ id, token }, edit)), code('read-only'))
  await w.handle({ op: 'opened', id, token, sig: await session.proveOpen(id) })
  for (const edit of attempts) await assert.rejects(w.handle(await renewed({ id, token }, edit)), code('read-only'))
  // Registering itself does not give it writing in what is open.
  await w.handle({ op: 'register', id, token, pub: c.newSigner().pub, name: 'x', sig: await session.proveOpen(id) }, { recent: false })
  for (const edit of attempts) await assert.rejects(w.handle(await renewed({ id, token }, edit)), code('read-only'))
  assert.deepEqual(store.tree.space, before)
})

test('everything recorded plus the account and the mail does not open again without the phone', async () => {
  const { w, id, token, item, session, share } = await infected()
  await w.handle({ op: 'opened', id, token, sig: await session.proveOpen(id) })
  await w.handle({ op: 'close', id, token })
  const me = { recent: true }
  const fresh = () => c.b64(c.random(16))
  // As the phone.
  let next = fresh()
  const fake = await chipSigner()
  await assert.rejects(w.handle({ op: 'phone', id: next, name: 'x', at: w.clock, sig: await fake.sign(await phoneDigest(next, w.clock)) }, me), code('replaced'))
  // As if it had the papers, with the signature of the space.
  const taken = await w.handle({ op: 'phone', id: next, name: 'x', paper: true }, me)
  await assert.rejects(w.handle({ op: 'opened', id: next, token: taken.token, sig: await session.proveOpen(next) }), code('denied'))
  await assert.rejects(w.handle({ op: 'release', id: next, token: taken.token, proof: await proveShare(share, next) }), code('ended'))
  for (const op of ['item', 'all', 'devices', 'save']) await assert.rejects(w.handle({ op, id: next, token: taken.token, item }))
  // Approving its own request from the account.
  const { id: mail } = await w.handle({ op: 'code', email: OWNER })
  next = fresh()
  const pc = await w.handle({ op: 'enter', id: next, mail, code: codeOf(w), name: 'x', offer: { commit: c.b64(c.random(32)) } })
  await w.handle({ op: 'answer', id: next, answer: {} }, me)
  await w.handle({ op: 'reveal', id: next, token: pc.token, reveal: {} })
  const grant = { epk: 'x', box: 'x' }
  for (const sig of [undefined, 'x', await fake.sign(await phoneDigest(next, w.clock, await grantDigest(grant)))]) await assert.rejects(w.handle({ op: 'grant', id: next, grant, at: w.clock, sig }, me), code('replaced'))
  await assert.rejects(w.handle({ op: 'release', id: next, token: pc.token, proof: await proveShare(share, next) }), code('ended'))
})

test('a signature of the phone serves for one request, one moment and one thing', async () => {
  const { w, phone } = await born()
  const at = w.clock
  const id = c.b64(c.random(16))
  const sig = await phone.phone.sign(phone.me.dev, await phoneDigest(id, at))
  const go = extra => w.handle({ op: 'phone', id, name: 'x', at, sig, ...extra }, { recent: true })
  await assert.rejects(go({ id: c.b64(c.random(16)) }), code('replaced'))
  await assert.rejects(go({ at: at + 1 }), code('replaced'))
  await go()
  await assert.rejects(go(), code('ended'))
  w.clock += 11 * 60000
  await assert.rejects(go(), code('clock'))
})

test('an infected registered computer cannot change who opens it', async () => {
  const { w, phone, store } = await born()
  const mine = w.pc()
  await mine.start()
  await borrowed(w, phone, mine)
  await mine.register()
  mine.lock()
  await new Promise(r => setTimeout(r, 30))
  // Its program changes what is sent: another paper, another phrase, another phone.
  const real = mine.api
  const evil = await kit.newHalves()
  const { session, stretched } = await (async () => {
    const r = JSON.parse(store.tree.space.record)
    const share = await openShare(r, phone.me.slot, phone.phone.map.get(phone.me.dev.pub))
    return openSpace(r, { space: 'vault', slot: phone.me.slot, phrase: PHRASE, share, server: store.tree.space.server })
  })()
  const old = session.devices().find(d => d.kind === 'lock').id
  const edits = [
    await session.addWay({ kind: 'lock', name: 'kit', owner: evil.owner }, stretched, old),
    await session.addWay({ kind: 'lock', name: 'otro', owner: evil.owner }, stretched),
    await session.addWay({ kind: 'gate', name: 'otro', owner: await c.lockFromP256() }, stretched),
    await session.setPhrase(c.newPhrase(7)),
  ]
  let tried = 0
  mine.api = async (op, body) => {
    if (op !== 'save') return real(op, body)
    for (const edit of edits) { await assert.rejects(real('save', { ...body, ...(await renewed({}, edit)), id: body.id }), code('phone-only')); tried++ }
    await assert.rejects(real('save', { ...body, phone: (await chipSigner()).pub }), code('denied'))
    return real(op, body)
  }
  await Promise.all([mine.open({ phrase: PHRASE }), approve(w, phone, mine)])
  assert.equal(tried, edits.length)
  assert.equal(mine.status, 'open')
})

test('the computer refuses a version older than the one the phone saw', async () => {
  const { w, phone, id, store } = await born()
  await phone.start()
  await phone.open({ phrase: PHRASE })
  const old = copy(store.tree.space.record)
  await phone.put(id, { title: 'Banco' }, { fields: [], note: 'nuevo' })
  phone.lock()
  const pc = w.pc({ signed: false })
  const real = pc.api
  pc.api = async (op, body) => { const out = await real(op, body); return op === 'release' ? { ...out, record: JSON.parse(old) } : out }
  await pc.start()
  await pc.sendCode(OWNER, 'es')
  await Promise.all([assert.rejects(pc.open({ phrase: PHRASE, code: codeOf(w) }), code('rollback')), approve(w, phone, pc)])
})

test('malformed requests are refused and change nothing', async () => {
  const { w, store } = await born()
  const open = Object.entries(store.tree.requests)[0][0]
  const token = c.b64(c.random(32))
  Object.assign(store.tree.requests[open], { state: 'open', at: w.clock, token: c.b64(await c.hash('token', token)) })
  const before = JSON.stringify(store.tree.space)
  const junk = [undefined, null, 0, -1, 1e400, '', 'x', '../space', '__proto__', [], {}, [[]], { __proto__: null, a: 1 }, 'A'.repeat(22), 'A'.repeat(43), 'A'.repeat(1e5), { epk: 1, box: {} }, true]
  const keys = ['id', 'token', 'record', 'items', 'server', 'doors', 'root', 'phone', 'mail', 'code', 'name', 'offer', 'device', 'at', 'sig', 'answer', 'grant', 'reveal', 'proof', 'item', 'pub', 'email', 'paper']
  const ops = ['state', 'create', 'code', 'enter', 'ask', 'phone', 'poll', 'reveal', 'release', 'opened', 'save', 'item', 'all', 'devices', 'register', 'retire', 'answer', 'look', 'grant']
  const pick = list => list[Math.floor(Math.random() * list.length)]
  for (let i = 0; i < 6000; i++) {
    const body = { op: pick(ops) }
    for (const k of keys) if (Math.random() < 0.6) body[k] = pick(junk)
    if (Math.random() < 0.6) Object.assign(body, { id: open, token })
    await w.handle(body, pick([null, { recent: false }, { recent: true }])).catch(() => {})
    assert.equal(JSON.stringify(store.tree.space), before, JSON.stringify(body).slice(0, 500))
  }
  assert.equal({}.a, undefined)
})
