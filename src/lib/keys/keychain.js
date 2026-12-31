import { KeysError, newKdf, openWith, sealTo } from './crypto.js'
import { quickOwner } from './kit.js'
import { createSpace, genuine, openSpace, Session } from './space.js'

// The Llavero of one device: what it remembers, how it opens and how its
// changes reach the server. No interface and no platform code here.
//   remote  { watch(onData, onError), save(updates), online() }
//           data = { record, items }; save throws { code: 'conflict' }
//   local   { get(key), set(key, value), del(key) }
//   device  hello.js, or the Android Keystore (web/keys/hosts.js)
//   boot    async () => text that changes when the machine restarts, or null
//
// What the device remembers (`me`): its slot, the signing key it trusts, the
// last version seen, when the phrase was last typed and the secret code of the
// paper kit sealed for the fingerprint. None of it opens anything by itself.
const SPACE = 'quick'
const DAY = 86400000
// The phrase comes back sooner at first, so it gets learned.
const EVERY = [1, 3, 7, 14].map(d => d * DAY)
const PAPER = [SPACE, 'paper']
const fail = code => { throw new KeysError(code) }
const paperSlot = record => Object.entries(record?.slots ?? {}).find(([, s]) => s.kind === 'lock' && s.kdf) ?? []

export class Keychain {
  #session = null
  #busy = Promise.resolve()
  constructor({ remote, local, device, boot = async () => null, now = Date.now, onChange = () => {} }) {
    Object.assign(this, { remote, local, device, boot, now, onChange })
    this.me = null
    this.data = null
    this.known = false
    this.warning = null
    this.stop = null
  }

  async start() {
    this.me = await this.local.get('me')
    this.copy = await this.local.get('copy')
    this.data = this.copy
    await this.#expire()
    this.stop = this.remote.watch(data => this.#onData(data), err => { this.warning = err?.code ?? 'offline'; this.onChange() })
    this.onChange()
  }

  dispose() { this.stop?.(); this.lock() }

  // Once the phrase is due, the key that opened with the fingerprint alone is gone.
  async #expire() {
    if (!this.me?.dev || !this.device.canOpen(this.me.dev)) return
    const { checked = 0, level = 0, boot } = this.me
    const age = this.now() - checked
    const due = age < -DAY || age > EVERY[Math.min(level, EVERY.length - 1)] || boot !== await this.boot()
    if (due) await this.#remember({ dev: await this.device.forget(this.me.dev) })
  }

  // new: no space yet · enroll: this device is not registered · phrase · locked
  // · open · wait: nothing known yet
  get status() {
    if (this.#session) return 'open'
    if (!this.data?.record) return this.known ? 'new' : 'wait'
    if (!this.me?.slot || !this.me.dev) return 'enroll'
    return this.device.canOpen(this.me.dev) ? 'locked' : 'phrase'
  }
  get readOnly() { return !this.remote.online() || this.warning === 'server' }

  async #onData(data) {
    this.known = true
    // Something was here and the server says it is gone: keep this copy.
    if (!data?.record) { if (this.copy) this.warning = 'server'; this.onChange(); return }
    this.latest = data
    if (this.#session) await this.#turn(() => this.#follow())
    else if (!this.me?.seen || data.record.gen >= this.me.seen.gen) this.data = data
    else this.warning = 'server'
    this.onChange()
  }

  #turn(run) {
    const next = this.#busy.then(run)
    this.#busy = next.catch(() => {})
    return next
  }

  async #follow() {
    if (!this.#session || !this.latest || this.latest.record.gen <= this.#session.seen.gen) return
    try {
      await this.#session.refresh(this.latest.record)
      await this.#trust(this.latest)
    } catch (err) {
      if (err.code === 'rekeyed') { this.data = this.latest; this.notice = 'rekeyed'; this.lock() }
      else this.warning = 'server'
    }
  }

  async #remember(part) { this.me = { ...this.me, ...part }; await this.local.set('me', this.me) }

  // A version that passed every check becomes the copy of this device.
  async #trust(data) {
    this.data = data
    this.copy = data
    await this.local.set('copy', data)
    if (this.me?.slot) await this.#remember({ seen: { gen: data.record.gen, epoch: data.record.epoch } })
  }

  async #save({ change, accept }) {
    const updates = { record: change.record }
    for (const [id, value] of Object.entries(change.items)) updates[`items/${id}`] = value
    await this.remote.save(updates)
    accept()
    const items = { ...this.data?.items }
    for (const [id, value] of Object.entries(change.items)) { if (value === null) delete items[id]; else items[id] = value }
    await this.#trust({ record: change.record, items })
  }

  // Another device may write first: take its version and try once more.
  #commit(edit) {
    return this.#turn(async () => {
      if (!this.#session) fail('closed')
      if (this.readOnly) fail('offline')
      const attempt = async () => { const e = await edit(this.#session); await this.#save(e); return e }
      try { return await attempt() } catch (err) {
        if (err.code !== 'conflict') throw err
        await this.#follow()
        if (!this.#session) fail('rekeyed')
        return attempt()
      }
    }).finally(() => this.onChange())
  }

  // ---------- ways in ----------
  async #register(dev, code, slot, root, session) {
    this.#session = session
    await this.#remember({
      slot, root, seen: session.seen, dev: dev.state, checked: this.now(), level: 0, boot: await this.boot(),
      paperLock: dev.paper.lock, paper: await sealTo(dev.paper.lock, code, PAPER),
    })
  }

  async create({ phrase, code, name }) {
    if (!this.known || this.data?.record) fail('exists')
    const kdf = newKdf()
    const paper = await quickOwner(phrase, code, kdf)
    const dev = await this.device.create()
    const made = await createSpace({ space: SPACE, ways: [{ kind: 'lock', name: 'kit', owner: paper, kdf }, { kind: 'lock', name, owner: dev.open }] })
    await this.remote.save({ record: made.change.record })
    const slot = Object.entries(made.change.record.slots).find(([, s]) => s.lock.pub === dev.open.lock.pub)[0]
    await this.#register(dev, code, slot, made.root, made.session)
    await this.#trust({ record: made.change.record, items: {} })
    this.onChange()
  }

  async #openWithPaper(record, phrase, code, root) {
    const [slot, info] = paperSlot(record)
    if (!slot) fail('tampered')
    const owner = await quickOwner(phrase, code, info.kdf)
    if (owner.lock.pub !== info.lock.pub) fail('wrong')
    return openSpace(record, { space: SPACE, slot, owner, root, seen: root ? this.me?.seen : null })
  }

  // First time on a device: phrase + code on paper, then the fingerprint.
  async enroll({ phrase, code, name }) {
    if (!this.remote.online()) fail('offline')
    const data = this.data
    const { session, root } = await this.#openWithPaper(data.record, phrase, code, null)
    const dev = await this.device.create()
    const old = session.devices().some(d => d.id === this.me?.slot) ? this.me.slot : null
    const edit = await session.addWay({ kind: 'lock', name, owner: dev.open }, null, old)
    this.me = null
    await this.#save(edit)
    await this.#register(dev, code, edit.id, root, session)
    this.onChange()
  }

  // The server copy goes first; if it fails its checks, this device's own copy
  // opens read-only and the interface says why.
  async #openFirst(open) {
    const data = this.data
    try {
      const out = await open(data)
      await this.#trust(data)
      return out
    } catch (err) {
      if (err.code === 'retired') await this.#retired()
      if (!['tampered', 'rollback', 'format'].includes(err.code) || !this.copy || this.copy === data) throw err
      const out = await open(this.copy)
      this.data = this.copy
      this.warning = 'server'
      return out
    }
  }

  // Another device removed this one: its copy goes too.
  async #retired() {
    this.lock()
    if (this.me?.dev) await this.device.remove(this.me.dev)
    this.me = this.copy = null
    await this.local.del('me')
    await this.local.del('copy')
  }

  async unlock() {
    await this.#expire()
    if (this.status !== 'locked') { this.onChange(); fail('phrase-needed') }
    const { slot, root, seen, dev } = this.me
    let owner = null
    const out = await this.#openFirst(async data => {
      if (!data.record.slots?.[slot]) fail(await genuine(data.record, root) ? 'retired' : 'tampered')
      owner ??= await this.device.open(dev)
      return openSpace(data.record, { space: SPACE, slot, owner, root, seen })
    })
    this.#session = out.session
    await this.#turn(() => this.#follow())
    this.onChange()
  }

  async #code(dev = this.me.dev) {
    const paper = await this.device.paper(dev)
    return { code: await openWith(paper.owner, this.me.paper, PAPER), renew: paper.renew }
  }

  // Phrase + fingerprint. The device gets a new key, and the old one stops working.
  async unlockWithPhrase(phrase) {
    const { root, slot } = this.me
    const { code, renew } = await this.#code()
    const { session } = await this.#openFirst(data => this.#openWithPaper(data.record, phrase, code, root))
    this.#session = session
    if (this.readOnly) { this.onChange(); return }
    const name = session.devices().find(d => d.id === slot)?.name
    if (name === undefined) { await this.#retired(); fail('retired') }
    const next = await renew()
    // Without connection halfway it stays open; the phrase is asked again next time.
    try {
      const edit = await this.#commit(s => s.addWay({ kind: 'lock', name, owner: next.open }, null, slot))
      await this.#remember({ slot: edit.id, dev: next.state, checked: this.now(), level: (this.me.level ?? 0) + 1, boot: await this.boot() })
    } catch (err) { console.warn(err) }
    this.onChange()
  }

  lock() {
    this.#session?.close()
    this.#session = null
    this.onChange()
  }

  // Forgets the registration, never the data.
  async forgetDevice() {
    this.lock()
    if (this.me?.dev) await this.device.remove(this.me.dev)
    this.me = this.me?.slot ? { slot: this.me.slot } : null
    await this.local.set('me', this.me)
    this.onChange()
  }

  // ---------- contents ----------
  list() { return this.#session?.list() ?? [] }
  devices() { return (this.#session?.devices() ?? []).map(d => ({ ...d, own: d.id === this.me?.slot, paper: d.name === 'kit' })) }
  read(id) {
    const sealed = this.data?.items?.[id]
    if (!this.#session) fail('closed')
    return sealed ? this.#session.read(id, sealed) : fail('missing')
  }
  async put(id, meta, body) {
    const key = id ?? Session.newItemId()
    await this.#commit(s => s.put(key, meta, body))
    return key
  }
  setMeta(id, meta) { return this.#commit(s => s.setMeta(id, meta)) }
  remove(id) { return this.#commit(s => s.remove(id)) }
  retire(id) { return id === this.me?.slot ? fail('own') : this.#commit(s => s.removeWay(id)) }

  // ---------- phrase, kit and backup ----------
  async paperCode() { return (await this.#code()).code }

  async changePhrase(phrase, newCode = null) {
    const old = await this.paperCode()
    const code = newCode ?? old
    const kdf = newKdf()
    const owner = await quickOwner(phrase, code, kdf)
    await this.#commit(s => s.addWay({ kind: 'lock', name: 'kit', owner, kdf }, null, s.devices().find(d => d.name === 'kit')?.id ?? null))
    const part = { checked: this.now(), level: 0 }
    if (newCode) part.paper = await sealTo(this.me.paperLock, newCode, PAPER)
    await this.#remember(part)
  }

  backup() {
    if (!this.#session) fail('closed')
    return JSON.stringify({ app: 'juanma-keys', ...this.copy })
  }

  // Adds what is missing here; an entry that already exists is never replaced.
  async restore(text, { phrase, code }) {
    let data
    try { data = JSON.parse(text) } catch { fail('format') }
    if (data?.app !== 'juanma-keys' || !data.record) fail('format')
    const { session } = await this.#openWithPaper(data.record, phrase, code, null)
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
}
