import { KeysError, b64, hash, openWith, random, readPhrase, same, sign, unb64, wipe } from './crypto.js'
import { halvesOwner } from './kit.js'
import { startComputer, startPhone } from './pairing.js'
import { createSpace, genuine, openShare, openSpace, proveShare, Session } from './space.js'
import { WAIT, askDigest, grantDigest, paperContext, phoneDigest } from './vault-server.js'

// The Vault on one device. Only works online and keeps nothing readable: no
// copy, no entries, no phrase. No interface and no platform code here.
//   api      async (op, body) => data; throws { code }   (vault-server.js)
//   local    { get(key), set(key, value), del(key) }
//   account  { signed(), again() }  again() signs in with Google once more
//   phone    { create(), open(state, purpose), sign(state, bytes), remove(state) }
//            only on the phone; the signature says it is there, without the finger
//   reader   { create(), open(state) }  fingerprint of a computer, or null
//
// `me` on the phone: { slot, root, seen, dev }. On a registered computer:
// { device, root, seen, dev }. None of it opens anything by itself.
const SPACE = 'vault'
const fail = code => { throw new KeysError(code) }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const kitSlot = record => Object.entries(record.slots).find(([, s]) => s.kind === 'lock')?.[0] ?? fail('tampered')
const checkOf = stretched => hash('phrase-check', stretched)

export class Vault {
  #session = null
  #live = null
  #pieces = null
  #check = null
  #turn = 0
  constructor({ api, local, account, phone = null, reader = null, name, every = 1200, now = Date.now, onChange = () => {} }) {
    Object.assign(this, { api, local, account, phone, reader, name, every, now, onChange })
    this.me = null
    this.stage = 'load'
    this.number = ''
    this.kind = null
    this.paper = false
    this.ready = false
  }

  get status() { return this.#session ? 'open' : this.stage }
  get readOnly() { return this.kind === 'borrowed' || this.paper }
  get warning() { return null }
  #to(stage) { this.stage = stage; this.onChange() }

  // What this device can do. Called on entering and after closing.
  async start() {
    if (this.#session || this.#live) return
    this.me = await this.local.get('vault')
    this.ready = true
    if (!this.account.signed()) { this.#to(this.phone ? 'account' : 'mail'); return }
    try {
      const { exists, known } = await this.api('state', { device: this.me?.device })
      if (this.#session || this.#live) return
      if (!exists) this.#to(this.phone ? 'new' : 'none')
      else if (this.phone) this.#to(this.me?.slot && this.me.dev?.sign ? 'phrase' : 'recover')
      else if (known) this.#to('phrase')
      else { if (this.me) await this.#forget(); this.#to('mail') }
    } catch (err) {
      if (err.code !== 'offline') console.warn(err)
      this.#to('offline')
    }
  }

  async #remember(part) { this.me = { ...this.me, ...part }; await this.local.set('vault', this.me) }
  async #forget() { this.me = null; await this.local.del('vault') }
  async #recent(run) {
    try { return await run() } catch (err) {
      if (err.code !== 'recent') throw err
      await this.account.again()
      return run()
    }
  }
  #call(op, body = {}) {
    if (!this.#live) fail('ended')
    return this.api(op, { ...this.#live, ...body })
  }

  #adopt(session, { kind, paper = false, stretched = null, check = null }) {
    this.#session = session
    this.#pieces = null
    this.kind = kind
    this.paper = paper
    this.#check = check
    wipe(stretched)
    this.onChange()
  }
  async #seen(root) { if (this.me) await this.#remember({ root, seen: this.#session?.seen ?? this.me.seen }) }

  // ---------- creating it, on the phone ----------
  async create({ phrase, halves }) {
    const id = b64(random(16))
    const dev = await this.phone.create()
    try {
      const made = await createSpace({ space: SPACE, phrase, ways: [{ kind: 'gate', name: this.name, owner: dev.owner }, { kind: 'lock', name: 'kit', owner: halves.owner }] })
      const { record, server, doors } = made.change
      const { token } = await this.#recent(() => this.api('create', { id, name: this.name, record, server, doors, root: made.root, phone: dev.pub }))
      this.#live = { id, token }
      const slot = Object.entries(record.slots).find(([, s]) => s.kind === 'gate')[0]
      await this.#remember({ slot, root: made.root, seen: made.session.seen, dev: dev.state })
      this.#adopt(made.session, { kind: 'phone', check: await checkOf(made.stretched), stretched: made.stretched })
    } catch (err) { await this.phone.remove(dev.state); throw err }
  }

  // ---------- opening ----------
  async sendCode(email, lang) {
    this.mail = (await this.api('code', { email, lang })).id
    this.#to('code')
  }

  // `code` is the one of the mail, on a computer that is not registered.
  async open({ phrase = null, halves = null, code = null }) {
    const words = phrase === null ? null : readPhrase(phrase)
    const owner = halves && await halvesOwner(halves.a, halves.b)
    if (this.phone) return this.#openPhone(words, owner)
    const id = b64(random(16))
    const pc = owner ? null : await startComputer(id)
    const kind = code === null ? 'own' : 'borrowed'
    const { record = null, token, question = null } = kind === 'borrowed'
      ? await this.api('enter', { id, mail: this.mail, code, name: this.name, offer: pc?.offer })
      : await this.#askOwn(id, pc?.offer)
    this.#live = { id, token }
    const turn = ++this.#turn
    try {
      if (owner) return await this.#openPaper(record, owner, kind, question)
      this.#to('wait')
      const share = await this.#pair(pc, turn)
      const { record: current, server } = await this.#call('release', { proof: await proveShare(share, id) })
      this.#pieces = { record: current, share, server, kind }
      await this.#finish(words)
    } catch (err) { await this.#stumble(err, turn) }
  }

  // A mistyped phrase keeps what the phone already approved: only the words
  // are asked again. Anything else ends this attempt.
  async #stumble(err, turn = this.#turn) {
    if (turn !== this.#turn) throw new KeysError('cancelled')
    if (err.code === 'wrong' && this.#pieces) { this.#to('again'); throw err }
    await this.cancel()
    throw err
  }
  async retry(phrase) {
    const words = readPhrase(phrase)
    if (!this.#pieces) fail('ended')
    try { await this.#finish(words) } catch (err) { await this.#stumble(err) }
  }

  // Drops what was halfway: the computer stops waiting, here and on the server.
  leave() {
    this.#turn++
    const live = this.#live
    this.#pieces?.session?.close()
    this.#live = this.#pieces = null
    this.number = ''
    this.stage = 'load'
    if (live) this.api('close', live).catch(() => {})
  }
  async cancel() {
    this.leave()
    await this.start()
  }

  async #askOwn(id, offer) {
    const seed = await this.reader.open(this.me.dev)
    const at = this.now()
    const sig = sign(seed, await askDigest({ id, device: this.me.device, at, name: this.name, offer }))
    return this.api('ask', { id, device: this.me.device, at, sig, name: this.name, offer })
  }

  async #until(turn, op, body, has) {
    const end = this.now() + WAIT
    let misses = 0
    while (this.now() < end) {
      if (turn !== this.#turn) fail('cancelled')
      try {
        const got = await this.api(op, body)
        misses = 0
        if (turn !== this.#turn) fail('cancelled')
        if (has(got)) return got
      } catch (err) { if (err.code !== 'offline' || ++misses > 5) throw err }
      await sleep(this.every)
    }
    return fail('ended')
  }

  async #pair(pc, turn) {
    const { answer } = await this.#until(turn, 'poll', this.#live, p => p.answer)
    const { message, number } = await pc.reveal(answer)
    await this.#call('reveal', { reveal: message })
    this.number = number
    this.#to('number')
    const { grant } = await this.#until(turn, 'poll', this.#live, p => p.grant)
    return pc.accept(grant)
  }

  // Opens with the three pieces and renews all of them before showing anything.
  async #finish(words) {
    const { record, share, server, kind } = this.#pieces
    const { session, stretched, root } = await openSpace(record, { space: SPACE, slot: share.slot, phrase: words, share, server, root: this.me?.root ?? null, seen: this.me?.seen ?? null })
    const check = await checkOf(stretched)
    try {
      // A borrowed computer writes nothing, not even the renewal: the next
      // opening in one of his devices makes it.
      if (kind === 'borrowed') await this.#call('opened', { sig: await session.proveOpen(this.#live.id) })
      else await this.#save(await session.rotate(stretched))
    } catch (err) { wipe(stretched); session.close(); this.#pieces = null; throw err }
    this.#adopt(session, { kind, stretched, check })
    await this.#seen(root)
  }

  async #openPhone(words, owner) {
    const id = b64(random(16))
    const { record, token, question } = await this.#recent(async () => this.api('phone', { id, name: this.name, ...(owner ? { paper: true } : await this.#signed(id, 'open')) }))
    this.#live = { id, token }
    const turn = ++this.#turn
    try {
      if (owner) return await this.#openPaper(record, owner, 'phone', question)
      const share = await this.#share(record, 'open')
      const { server, record: current } = await this.#call('release', { proof: await proveShare(share, id) })
      this.#pieces = { record: current, share, server, kind: 'phone' }
      await this.#finish(words)
    } catch (err) { await this.#stumble(err, turn) }
  }

  async #signed(id, what) {
    const at = this.now()
    return { at, sig: await this.phone.sign(this.me.dev, await phoneDigest(id, at, what)) }
  }

  // Said with the version the phone saw, so the server cannot give the computer
  // another one from before the last changes.
  async #share(record, purpose) {
    const { slot, root, seen, dev } = this.me
    if (!await genuine(record, root)) fail('tampered')
    if (!record.slots[slot]) fail('replaced')
    return { ...await openShare(record, slot, await this.phone.open(dev, purpose), seen), slot, gen: record.gen }
  }

  async #openPaper(record, owner, kind, question) {
    const slot = kitSlot(record)
    if (owner.lock.pub !== record.slots[slot].lock.pub) fail('halves')
    const { session } = await openSpace(record, { space: SPACE, slot, owner, root: this.me?.root ?? null, seen: this.me?.seen ?? null })
    await this.#call('opened', { answer: await openWith(owner, question, paperContext(this.#live.id)) })
    // On the phone the way goes on to a new phrase (`takeOver`).
    if (kind === 'phone') { this.#pieces = { session }; return }
    this.#adopt(session, { kind, paper: true })
  }

  // After the paper: a new phrase, and this phone in the place of the lost one.
  async takeOver(phrase) {
    const session = this.#pieces?.session ?? fail('ended')
    const dev = await this.phone.create()
    try {
      const edit = await session.setPhrase(phrase, { name: this.name, owner: dev.owner })
      await this.#save(edit, { phone: dev.pub })
      if (this.me?.dev) await this.phone.remove(this.me.dev)
      const root = session.root
      this.me = null
      await this.#remember({ slot: edit.id, root, seen: session.seen, dev: dev.state })
      this.#adopt(session, { kind: 'phone', check: await checkOf(edit.stretched), stretched: edit.stretched })
    } catch (err) { await this.phone.remove(dev.state); throw err }
  }

  // ---------- approving from the phone ----------
  async pending() {
    if (!this.phone || !this.account.signed()) return { ask: null, open: null }
    this.me ??= await this.local.get('vault')
    return this.me?.slot ? this.api('pending', {}) : { ask: null, open: null }
  }
  refuse(id) { return this.api('refuse', { id }) }

  // Resolves once the computer shows its number. `grant(typed)` checks it,
  // asks for the fingerprint and sends the share, sealed for that computer.
  async approve({ id, offer }) {
    const turn = ++this.#turn
    const phone = await startPhone(id, offer)
    await this.api('answer', { id, answer: phone.answer })
    const { reveal, record } = await this.#until(turn, 'look', { id }, r => r.reveal)
    await phone.check(reveal)
    return async typed => {
      try {
        const grant = await phone.grant(typed, () => this.#share(record, 'approve'))
        await this.api('grant', { id, grant, ...await this.#signed(id, await grantDigest(grant)) })
        await this.#remember({ seen: { gen: record.gen, epoch: record.epoch } })
      } catch (err) { this.refuse(id).catch(() => {}); throw err }
    }
  }
  stopApproving() { this.#turn++ }

  // ---------- contents ----------
  async #save({ change, accept }, extra = {}) {
    const { record, items, server, doors } = change
    await this.#call('save', { record, items, ...(server ? { server, doors } : {}), ...extra })
    accept()
  }
  async #commit(edit) {
    if (!this.#session) fail('closed')
    if (this.readOnly) fail('read-only')
    try {
      const change = await edit(this.#session)
      await this.#save(change)
      await this.#seen(this.#session.root)
      return change
    } catch (err) {
      if (['conflict', 'ended'].includes(err.code)) { this.notice = 'elsewhere'; this.lock() }
      throw err
    } finally { this.onChange() }
  }

  list() { return this.#session?.list() ?? [] }
  async read(id) {
    if (!this.#session) fail('closed')
    try { return await this.#session.read(id, (await this.#call('item', { item: id })).sealed) } catch (err) {
      if (err.code === 'ended') { this.notice = 'elsewhere'; this.lock() }
      throw err
    }
  }
  async put(id, meta, body) {
    const key = id ?? Session.newItemId()
    await this.#commit(s => s.put(key, meta, body))
    return key
  }
  setMeta(id, meta) { return this.#commit(s => s.setMeta(id, meta)) }
  remove(id) { return this.#commit(s => s.remove(id)) }

  // ---------- devices ----------
  // Who can open it is only changed from the phone.
  get canChange() { return !!this.phone && !this.readOnly }
  get registered() { return !!this.me?.device }
  get canRegister() { return !!this.#session && !this.registered && this.kind === 'borrowed' && !this.paper && !!this.reader && this.account.signed() }
  async register() {
    if (!this.canRegister) fail('account')
    const { state, pub } = await this.reader.create()
    const { device } = await this.#call('register', { pub, name: this.name, sig: await this.#session.proveOpen(this.#live.id) })
    this.me = null
    await this.#remember({ device, dev: state, root: this.#session.root, seen: this.#session.seen })
    this.onChange()
  }
  async devices() {
    const { devices } = await this.#call('devices')
    const ways = this.#session.devices().map(d => ({ ...d, paper: d.kind === 'lock', fixed: true, own: !!this.phone && d.id === this.me?.slot }))
    return [...ways, ...devices.map(d => ({ ...d, own: d.id === this.me?.device }))]
  }
  retire(device) { return this.#call('retire', { device }) }

  // ---------- phrase, paper and backup ----------
  async changePhrase(phrase) {
    if (!this.canChange) fail('phone-only')
    const edit = await this.#commit(s => s.setPhrase(phrase))
    this.#check = await checkOf(edit.stretched)
    wipe(edit.stretched)
  }
  // The gate is sealed again, so the phrase is needed, and a mistyped one
  // would leave him outside: it is compared first.
  async changePaper(phrase, halves) {
    if (!this.canChange) fail('phone-only')
    const stretched = await this.#stretched(phrase)
    try {
      const old = this.#session.devices().find(d => d.kind === 'lock')?.id ?? null
      await this.#commit(s => s.addWay({ kind: 'lock', name: 'kit', owner: halves.owner }, stretched, old))
    } finally { wipe(stretched) }
  }
  async #stretched(phrase) {
    if (!this.#session || !this.#check) fail('closed')
    const stretched = this.#session.stretch(phrase)
    if (same(await checkOf(stretched), this.#check)) return stretched
    wipe(stretched)
    return fail('wrong')
  }
  async checkPhrase(phrase) { wipe(await this.#stretched(phrase)) }

  async backup() { return JSON.stringify({ app: 'juanma-keys-vault', ...await this.#call('all') }) }

  // Adds what is missing; an entry that already exists is never replaced.
  async restore(text, { a, b }) {
    let data
    try { data = JSON.parse(text) } catch { fail('format') }
    if (data?.app !== 'juanma-keys-vault' || !data.record) fail('format')
    const owner = await halvesOwner(a, b)
    const slot = kitSlot(data.record)
    if (owner.lock.pub !== data.record.slots[slot].lock.pub) fail('halves')
    const { session } = await openSpace(data.record, { space: SPACE, slot, owner })
    const have = new Set(this.list().map(i => i.id))
    let added = 0
    try {
      for (const { id, rev, updated, ...meta } of session.list()) {
        if (have.has(id)) continue
        await this.put(id, meta, await session.read(id, data.items[id]))
        added++
      }
    } finally { session.close() }
    return added
  }

  // ---------- closing ----------
  lock() {
    if (!this.#session && !this.#live) return
    this.#session?.close()
    this.#session = this.#check = this.kind = null
    this.paper = false
    this.leave()
    this.onChange()
    this.start().catch(console.warn)
  }
}
