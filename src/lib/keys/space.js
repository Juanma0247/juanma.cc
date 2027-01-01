import {
  KeysError, b64, checkKdf, derive, hash, newKdf, newSigner, open, openWith, random, seal, sealTo, sign, stretch, unb64, verify, wipe,
} from './crypto.js'

// One space of Keys (`quick` or `vault`) as the server stores it:
//   record  { v, space, gen, epoch, kdf, slots, manifest, sig }
//   items   { id: ciphertext }
// The manifest is the encrypted index: titles, folders, the key and version of
// every item and the list of authorized devices. `gen` grows with every write
// and `epoch` with every new data key.
//
// Ways in (slots):
//   lock  the data key sealed for a device or for the paper kit
//   gate  the data key under phrase + share held by the phone + share held by
//         the server; both shares are new in every epoch. The server also keeps
//         a `door` of the phone's share: it can tell who has that share, and
//         hands over its own only to them, without being able to compute it.
//
// Anyone can seal something for a public lock, so a `lock` alone does not prove
// that the space is genuine. The record is signed, and whoever opens it by lock
// must already know the public signing key: pinned on the device, or kept in
// `anchor`, which only the owner of that secret can write.
export const VERSION = 1
export const clone = v => JSON.parse(JSON.stringify(v))
const fail = code => { throw new KeysError(code) }
const newId = () => b64(random(12))
const sorted = o => JSON.stringify(o, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v))

const digest = r => hash('record', sorted({ v: r.v, space: r.space, gen: r.gen, epoch: r.epoch, kdf: r.kdf ?? null, slots: r.slots, manifest: r.manifest }))
const context = (r, ...rest) => [r.space, ...rest]
const manifestContext = r => context(r, 'manifest', r.epoch, r.gen)

const gateKey = (r, id, stretched, phone, server) =>
  derive([stretched, unb64(phone), unb64(server)], sorted(['gate', r.space, id, r.epoch, r.kdf]))

const doorOf = async share => b64(await derive([unb64(share)], 'door'))
export const proofFor = async (door, id) => b64(await derive([unb64(door)], `proof/${id}`))
export const proveShare = async (share, id) => proofFor(await doorOf(share.share), id)

async function writeSlots(r, manifest, dek, stretched) {
  const server = Object.values(manifest.slots).some(s => s.kind === 'gate') ? b64(random(32)) : null
  const doors = server ? {} : null
  if (server && !stretched) fail('phrase-needed')
  r.slots = {}
  for (const [id, info] of Object.entries(manifest.slots)) {
    const slot = { kind: info.kind, lock: info.lock }
    if (info.anchor) slot.anchor = info.anchor
    if (info.kdf) slot.kdf = info.kdf
    if (info.kind === 'lock') {
      slot.wrap = await sealTo(info.lock, b64(dek), context(r, 'slot', id, r.epoch))
    } else {
      const phone = b64(random(32))
      doors[id] = await doorOf(phone)
      slot.share = await sealTo(info.lock, { share: phone, epoch: r.epoch, gen: r.gen }, context(r, 'share', id, r.epoch))
      const key = await gateKey(r, id, stretched, phone, server)
      slot.wrap = await seal(key, b64(dek), context(r, 'slot', id, r.epoch))
      wipe(key)
    }
    r.slots[id] = slot
  }
  return { server, doors }
}

async function finish(r, manifest, dek) {
  r.manifest = await seal(dek, { ...manifest, gen: r.gen, epoch: r.epoch, kdf: r.kdf ?? null }, manifestContext(r))
  r.sig = sign(manifest.signer.seed, await digest(r))
}

async function describeSlot(space, id, { kind, name, owner, kdf = null }, root) {
  if (!['lock', 'gate'].includes(kind)) fail('format')
  const info = { kind, name: String(name ?? ''), lock: owner.lock, added: Date.now() }
  // Settings of a phrase that belongs to this way only (the paper kit).
  if (kdf) info.kdf = checkKdf(kdf)
  if (kind === 'lock' && owner.anchorKey) {
    const key = await owner.anchorKey()
    info.anchor = await seal(key, root, [space, 'anchor', id])
    wipe(key)
  }
  return info
}

export async function createSpace({ space, ways, phrase = null, kdf = null }) {
  if (!ways?.length) fail('format')
  const gated = ways.some(w => w.kind === 'gate')
  const settings = gated ? checkKdf(kdf ?? newKdf()) : null
  const stretched = gated ? stretch(phrase, settings) : null
  const signer = newSigner()
  const manifest = { signer, slots: {}, items: {} }
  for (const way of ways) {
    const id = newId()
    manifest.slots[id] = await describeSlot(space, id, way, signer.pub)
  }
  const dek = random(32)
  const record = { v: VERSION, space, gen: 1, epoch: 1, kdf: settings }
  const shares = await writeSlots(record, manifest, dek, stretched)
  await finish(record, manifest, dek)
  return { change: { record, items: {}, ...shares }, session: new Session(record, manifest, dek), root: signer.pub, stretched }
}

// The phone calls this after the fingerprint; `share` then travels to the
// computer through pairing.js, or is used right there. The phone also refuses
// to approve an older version, since a borrowed computer cannot notice it.
export async function openShare(record, id, owner, seen = null) {
  if (seen && (record.gen < seen.gen || record.epoch < seen.epoch)) fail('rollback')
  const slot = record.slots?.[id]
  if (slot?.kind !== 'gate') fail('slot')
  return openWith(owner, slot.share, context(record, 'share', id, record.epoch))
}

// What only someone who opened the space can sign: the server asks for it.
const openedDigest = id => hash('opened', id)
export const provesOpen = async (root, id, sig) => verify(root, await openedDigest(id), sig)

// Signed by the space this device trusts, checked without opening it.
export const genuine = async (record, root) => verify(root, await digest(record), record?.sig)

// The ways in, as anyone can see them: the server compares them, because only
// the phone may change who can open the space.
export const waysOf = r => sorted([r.kdf ?? null, Object.entries(r.slots).map(([id, { kind, lock, anchor, kdf }]) => ({ id, kind, lock, anchor, kdf })).sort((a, b) => (a.id < b.id ? -1 : 1))])

async function readManifest(record, dek, trusted) {
  const manifest = await open(dek, record.manifest, manifestContext(record))
  if (manifest.gen !== record.gen || manifest.epoch !== record.epoch || sorted(manifest.kdf) !== sorted(record.kdf ?? null)) fail('tampered')
  if ((trusted && manifest.signer.pub !== trusted) || !verify(manifest.signer.pub, await digest(record), record.sig)) fail('tampered')
  if (sorted(Object.keys(manifest.slots).sort()) !== sorted(Object.keys(record.slots).sort())) fail('tampered')
  for (const [key, info] of Object.entries(manifest.slots)) if (sorted(info.lock) !== sorted(record.slots[key].lock)) fail('tampered')
  return manifest
}

// `seen` is the last { gen, epoch } this device accepted.
export async function openSpace(record, { slot: id, owner = null, root = null, phrase = null, share = null, server = null, seen = null, space }) {
  if (record?.v !== VERSION || record.space !== space) fail('format')
  if (seen && (record.gen < seen.gen || record.epoch < seen.epoch)) fail('rollback')
  const slot = record.slots?.[id]
  if (!slot) fail('slot')
  let dek
  let stretched = null
  let trusted = root
  if (slot.kind === 'lock') {
    if (!trusted && slot.anchor && owner.anchorKey) {
      const key = await owner.anchorKey()
      trusted = await open(key, slot.anchor, [space, 'anchor', id])
      wipe(key)
    }
    if (!trusted) fail('unknown-space')
    if (!verify(trusted, await digest(record), record.sig)) fail('tampered')
    dek = unb64(await openWith(owner, slot.wrap, context(record, 'slot', id, record.epoch)))
  } else if (slot.kind === 'gate') {
    if (!share || !server) fail('factor-missing')
    if (share.epoch !== record.epoch || record.gen < share.gen) fail('rollback')
    stretched = stretch(phrase, record.kdf)
    const key = await gateKey(record, id, stretched, share.share, server)
    try {
      dek = unb64(await open(key, slot.wrap, context(record, 'slot', id, record.epoch)))
    } catch (err) {
      wipe(stretched)
      throw err.code === 'tampered' ? new KeysError('wrong') : err
    } finally { wipe(key) }
  } else fail('format')

  const manifest = await readManifest(record, dek, trusted)
  return { session: new Session(record, manifest, dek), stretched, root: manifest.signer.pub }
}

// An open space. Methods prepare a change; nothing is taken as done until the
// server stored it and `accept` is called, so a failed write leaves no trace.
export class Session {
  #record
  #manifest
  #dek
  constructor(record, manifest, dek) { this.#record = clone(record); this.#manifest = clone(manifest); this.#dek = dek }

  get seen() { return { gen: this.#record.gen, epoch: this.#record.epoch } }
  get closed() { return !this.#dek }
  get root() { return this.#live().signer.pub }
  stretch(phrase) { return stretch(phrase, this.#record.kdf) }
  list() { return Object.entries(this.#live().items).map(([id, { key, ...meta }]) => ({ id, ...clone(meta) })) }
  devices() { return Object.entries(this.#live().slots).map(([id, s]) => ({ id, kind: s.kind, name: s.name, added: s.added })) }

  #live() { return this.#dek ? this.#manifest : fail('closed') }

  // Takes a newer version written by another device. A new data key cannot be
  // followed from here: the space has to be opened again.
  async refresh(record) {
    this.#live()
    const next = clone(record)
    if (next.v !== VERSION || next.space !== this.#record.space) fail('format')
    if (next.gen < this.#record.gen || next.epoch < this.#record.epoch) fail('rollback')
    if (next.epoch !== this.#record.epoch) fail('rekeyed')
    const manifest = await readManifest(next, this.#dek, this.#manifest.signer.pub)
    this.#record = next
    this.#manifest = manifest
  }

  async read(id, sealed) {
    const item = this.#live().items[id]
    if (!item) fail('missing')
    return open(unb64(item.key), sealed, context(this.#record, 'item', id, item.rev))
  }

  async #change(edit, { stretched, newKey = false } = {}) {
    const manifest = clone(this.#live())
    const record = clone(this.#record)
    const items = {}
    record.gen++
    await edit(manifest, items, record)
    let dek = this.#dek.slice()
    let shares = { server: null, doors: null }
    if (newKey) {
      dek = random(32)
      record.epoch++
      shares = await writeSlots(record, manifest, dek, stretched)
    }
    await finish(record, manifest, dek)
    const change = { record, items, ...shares, after: this.#record.gen }
    return { change, accept: () => { this.#record = clone(record); this.#manifest = manifest; if (newKey) wipe(this.#dek); this.#dek = dek } }
  }

  // Every edit gives the item a new key and a new version.
  put(id, meta, body) {
    return this.#change(async (m, items) => {
      const key = random(32)
      const rev = (m.items[id]?.rev ?? 0) + 1
      items[id] = await seal(key, body, context(this.#record, 'item', id, rev))
      m.items[id] = { ...meta, rev, key: b64(key), updated: Date.now() }
    })
  }
  static newItemId() { return newId() }

  setMeta(id, meta) {
    return this.#change(m => {
      const item = m.items[id] ?? fail('missing')
      m.items[id] = { ...item, ...meta, rev: item.rev, key: item.key }
    })
  }

  remove(ids) {
    return this.#change((m, items) => { for (const id of [].concat(ids)) { delete m.items[id]; items[id] = null } })
  }

  rotate(stretched = null) { return this.#change(() => {}, { stretched, newKey: true }) }

  async proveOpen(id) { return sign(this.#live().signer.seed, await openedDigest(id)) }

  // A new phrase for the gates. `phone` also replaces every phone there was:
  // it is how the paper kit brings a new one in.
  async setPhrase(phrase, phone = null) {
    const kdf = newKdf()
    const stretched = stretch(phrase, kdf)
    const id = phone ? newId() : null
    const edit = await this.#change(async (m, _items, record) => {
      record.kdf = kdf
      if (!phone) return
      for (const [old, s] of Object.entries(m.slots)) if (s.kind === 'gate') delete m.slots[old]
      m.slots[id] = await describeSlot(record.space, id, { ...phone, kind: 'gate' }, m.signer.pub)
    }, { stretched, newKey: true })
    return { ...edit, stretched, id }
  }

  // `replaces` retires another way in the same write.
  async addWay(way, stretched = null, replaces = null) {
    const id = newId()
    const edit = await this.#change(async m => {
      if (replaces) delete m.slots[replaces]
      m.slots[id] = await describeSlot(this.#record.space, id, way, m.signer.pub)
    }, { stretched, newKey: true })
    return { ...edit, id }
  }

  removeWay(id, stretched = null) {
    return this.#change(m => {
      if (!m.slots[id]) fail('missing')
      delete m.slots[id]
      if (!Object.keys(m.slots).length) fail('last-way')
    }, { stretched, newKey: true })
  }

  close() { wipe(this.#dek); this.#dek = null; this.#manifest = null }
}
