// The Llavero on several devices against a server that can lie: npm run test:keys
import assert from 'node:assert/strict'
import test from 'node:test'
import * as c from '../src/lib/keys/crypto.js'
import { Keychain } from '../src/lib/keys/keychain.js'
import { newSecretKey } from '../src/lib/keys/kit.js'
import { newPassword } from '../src/lib/keys/generator.js'
import { code, copy, flip } from './keys-test-kit.mjs'

const DAY = 86400000
const PHRASE = c.newPhrase(5)
const PAPER = await newSecretKey()

// Same rules as database.rules.json: one version more, or nothing.
class Cloud {
  data = null
  #watchers = new Set()
  remote(link = { on: true }) {
    return {
      online: () => link.on,
      watch: cb => { const fn = () => link.on && cb(copy(this.data)); this.#watchers.add(fn); fn(); return () => this.#watchers.delete(fn) },
      save: async updates => {
        if (!link.on) throw new Error('offline')
        if (updates.record.gen !== (this.data?.record.gen ?? 0) + 1) throw new c.KeysError('conflict')
        const next = copy(this.data ?? { items: {} })
        for (const [path, value] of Object.entries(copy(updates))) {
          if (path === 'record') next.record = value
          else if (value === null) delete next.items[path.slice(6)]
          else next.items[path.slice(6)] = value
        }
        this.data = next
        this.tell()
      },
    }
  }
  tell() { this.#watchers.forEach(fn => fn()) }
}

// Same contract as hello.js, with the chip replaced by random bytes.
function chip() {
  const secret = c.random(32)
  const own = async share => c.lockFromSecret(await c.derive([secret, c.unb64(share)], 'test/open'))
  const paper = async () => c.lockFromSecret(await c.derive([secret], 'test/paper'))
  const fresh = () => c.b64(c.random(32))
  return {
    touches: 0,
    async create() { this.touches++; const share = fresh(); return { state: { share }, open: await own(share), paper: await paper() } },
    async open(s) { this.touches++; return own(s.share) },
    async paper() { this.touches++; return { owner: await paper(), renew: async () => { const share = fresh(); return { state: { share }, open: await own(share) } } } },
    canOpen: s => !!s?.share,
    forget: async s => ({ ...s, share: null }),
    remove: async () => {},
  }
}

function machine(cloud) {
  const disk = new Map()
  const m = { disk, device: chip(), clock: Date.now(), bootId: '1', link: { on: true } }
  m.start = async () => {
    m.keys?.dispose()
    m.keys = new Keychain({
      remote: cloud.remote(m.link), device: m.device, boot: async () => m.bootId, now: () => m.clock,
      local: { get: async k => (disk.has(k) ? copy(disk.get(k)) : null), set: async (k, v) => { disk.set(k, copy(v)) }, del: async k => { disk.delete(k) } },
    })
    await m.keys.start()
    return m.keys
  }
  return m
}

async function setup() {
  const cloud = new Cloud()
  const pc = machine(cloud)
  await pc.start()
  await pc.keys.create({ phrase: PHRASE, code: PAPER, name: 'pc' })
  const id = await pc.keys.put(null, { title: 'Banco', folder: '' }, { fields: [], note: 'clave-uno' })
  return { cloud, pc, id }
}
const settle = () => new Promise(r => setTimeout(r, 60))

test('create, close and open with the fingerprint; nothing readable is stored', async () => {
  const { cloud, pc, id } = await setup()
  assert.equal((await pc.start()).status, 'locked')
  await pc.keys.unlock()
  assert.equal((await pc.keys.read(id)).note, 'clave-uno')
  const stored = JSON.stringify([cloud.data, [...pc.disk]])
  for (const secret of ['Banco', 'clave-uno', PAPER, PHRASE.split(' ')[0] + ' ']) assert.ok(!stored.includes(secret), secret)
  pc.keys.lock()
  assert.deepEqual(pc.keys.list(), [])
  await assert.rejects(async () => pc.keys.read(id), code('closed'))
})

test('the phrase comes back when due or after a restart, and renews the key of the device', async () => {
  const { cloud, pc, id } = await setup()
  const before = copy([...pc.disk])
  pc.clock += 2 * DAY
  assert.equal((await pc.start()).status, 'phrase')
  assert.equal(pc.disk.get('me').dev.share, null)
  await assert.rejects(pc.keys.unlock(), code('phrase-needed'))
  await assert.rejects(pc.keys.unlockWithPhrase(c.newPhrase(5)), code('wrong'))
  await pc.keys.unlockWithPhrase(PHRASE)
  assert.equal((await pc.keys.read(id)).note, 'clave-uno')
  assert.equal((await pc.start()).status, 'locked')
  await pc.keys.unlock()
  // A disk copied before the renewal opens nothing of the current version.
  const thief = machine(cloud)
  thief.device = pc.device
  before.forEach(([k, v]) => thief.disk.set(k, v))
  await thief.start()
  await assert.rejects(thief.keys.unlock(), code('retired'))
  assert.equal(thief.disk.size, 0)
  pc.bootId = '2'
  assert.equal((await pc.start()).status, 'phrase')
})

test('second device: needs phrase and paper, and both follow each other', async () => {
  const { cloud, pc, id } = await setup()
  const phone = machine(cloud)
  assert.equal((await phone.start()).status, 'enroll')
  await assert.rejects(phone.keys.enroll({ phrase: PHRASE, code: await newSecretKey(), name: 'x' }), code('wrong'))
  await phone.keys.enroll({ phrase: PHRASE, code: PAPER, name: 'phone' })
  await settle()
  assert.equal(pc.keys.status, 'locked')
  assert.equal(pc.keys.notice, 'rekeyed')
  await pc.keys.unlock()
  const other = await phone.keys.put(null, { title: 'Wifi' }, { note: 'dos' })
  await settle()
  assert.equal((await pc.keys.read(other)).note, 'dos')
  // Written at the same time: the second one retries on top of the first.
  await Promise.all([pc.keys.put(id, { title: 'Banco' }, { note: 'pc' }), phone.keys.put(other, { title: 'Wifi' }, { note: 'phone' })])
  await settle()
  assert.equal((await phone.keys.read(id)).note, 'pc')
  assert.equal((await pc.keys.read(other)).note, 'phone')
  await assert.rejects(async () => pc.keys.retire(pc.keys.devices().find(d => d.own).id), code('own'))
  await pc.keys.retire(pc.keys.devices().find(d => d.name === 'phone').id)
  await settle()
  await phone.start()
  await assert.rejects(phone.keys.unlock(), code('retired'))
  assert.equal(phone.disk.size, 0)
})

test('a lying server: altered, old, foreign or missing data never replaces the good copy', async () => {
  const { cloud, pc, id } = await setup()
  const good = copy(cloud.data)
  const open = async data => { cloud.data = data; await pc.start(); await pc.keys.unlock(); return pc.keys }
  const altered = copy(good)
  altered.record.gen++
  altered.record.manifest = flip(altered.record.manifest)
  const noSlots = copy(good)
  noSlots.record.gen++
  noSlots.record.slots = {}
  const stranger = new Cloud()
  const evil = machine(stranger)
  await evil.start()
  await evil.keys.create({ phrase: PHRASE, code: PAPER, name: 'evil' })
  const foreign = copy(stranger.data)
  foreign.record.gen = good.record.gen + 5
  const older = copy(good)
  older.record.gen--
  for (const bad of [altered, noSlots, foreign, older, null]) {
    const keys = await open(bad)
    assert.equal(keys.warning, 'server')
    assert.equal((await keys.read(id)).note, 'clave-uno')
    await assert.rejects(keys.put(id, { title: 'x' }, {}), code('offline'))
  }
  assert.equal((await open(good)).readOnly, false)
})

test('offline: opens the encrypted copy, read only', async () => {
  const { pc, id } = await setup()
  pc.link.on = false
  await pc.start()
  await pc.keys.unlock()
  assert.equal((await pc.keys.read(id)).note, 'clave-uno')
  await assert.rejects(pc.keys.put(null, { title: 'x' }, {}), code('offline'))
  pc.clock += 2 * DAY
  await pc.start()
  await pc.keys.unlockWithPhrase(PHRASE)
  assert.equal((await pc.keys.read(id)).note, 'clave-uno')
  assert.equal((await pc.start()).status, 'phrase')
})

test('new phrase and new paper retire the old ones; a backup opens with its own', async () => {
  const { cloud, pc, id } = await setup()
  const saved = pc.keys.backup()
  const phrase = c.newPhrase(5)
  const paper = await newSecretKey()
  await pc.keys.changePhrase(phrase, paper)
  const phone = machine(cloud)
  await phone.start()
  await assert.rejects(phone.keys.enroll({ phrase: PHRASE, code: PAPER, name: 'x' }), code('wrong'))
  await phone.keys.enroll({ phrase, code: paper, name: 'phone' })
  await phone.keys.remove(id)
  assert.equal(phone.keys.list().length, 0)
  await assert.rejects(phone.keys.restore(saved, { phrase, code: paper }), code('wrong'))
  assert.equal(await phone.keys.restore(saved, { phrase: PHRASE, code: PAPER }), 1)
  assert.equal((await phone.keys.read(id)).note, 'clave-uno')
  assert.equal(await phone.keys.restore(saved, { phrase: PHRASE, code: PAPER }), 0)
  pc.bootId = '9'
  await pc.start()
  await pc.keys.unlockWithPhrase(phrase)
})

test('generated passwords carry every chosen set and do not repeat', () => {
  const seen = new Set()
  for (let i = 0; i < 500; i++) {
    const p = newPassword({ length: 16 })
    assert.equal(p.length, 16)
    assert.match(p, /[a-z]/); assert.match(p, /[A-Z]/); assert.match(p, /\d/); assert.match(p, /[^A-Za-z0-9]/)
    seen.add(p)
  }
  assert.equal(seen.size, 500)
  assert.equal(newPassword({ length: NaN }).length, 20)
  assert.match(newPassword({ length: 12, digits: false, symbols: false }), /^[A-Za-z]{12}$/)
})
