import { b64, hash, random, ready, same, sealTo, unb64, verify, verifyP256 } from './crypto.js'
import { VERSION, genuine, proofFor, provesOpen, waysOf } from './space.js'

// The server of the Vault, without any platform code: src/pages/api/keys.ts
// gives it the database, the mail and the notifications, and the tests attack
// this same file over a database in memory.
//   store   { get(path), update(path, fn) }  fn(current) gives the next value,
//           or undefined to leave it; resolves with whether it was written
//   mail({ to, kind, code, name, lang }), push({ kind, name })  tell the owner
//   owner   the only address that receives codes
//
// It never learns the phrase nor the share of the phone. What it does:
//   1. hands over nothing until whoever asks is identified: the fingerprint of
//      a registered computer plus the account, or a code sent by mail
//   2. carries the messages between the computer and the phone
//   3. gives its share only to whoever proves to have the one of the phone
//   4. accepts only versions signed by someone who opened the space
//
// Whoever watched one opening in an infected computer knows the phrase, the
// share of the phone at that moment and the signing key of the space. None of
// that is taken here as being the phone or having the papers: the phone signs
// with a key of its chip, and the papers answer a question only they can open.
// A computer that is not registered writes nothing, and no computer can change
// the ways in.
const MINUTE = 60000
const HOUR = 60 * MINUTE
export const WAIT = 3 * MINUTE
const LASTS = { borrowed: 30 * MINUTE, own: HOUR, phone: HOUR }
const CODE_LASTS = 10 * MINUTE
const CODE_TRIES = 5
const MAILS = { hour: 6, day: 15 }
// Times the share of the server may be given without the space being opened.
const RELEASES = 10
const SKEW = 10 * MINUTE
const SPACE = 'space'

const REQUEST_ID = /^[\w-]{22}$/
const SHORT_ID = /^[\w-]{16}$/
const KEY = /^[\w-]{43}$/
const CHIP = /^[\w-]{87}$/

export class Refused extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status }
}
const refuse = (code, status) => { throw new Refused(code, status) }
const need = (ok, code = 'format', status) => { if (!ok) refuse(code, status) }
const text = (v, max) => (typeof v === 'string' ? v.replace(/[\p{C}]/gu, '').trim().slice(0, max) : '')
const small = (v, max = 4000) => { need(v && typeof v === 'object' && JSON.stringify(v).length <= max); return v }
const digestOf = async (...parts) => b64(await hash(...parts))
const equal = (a, b) => { try { return same(unb64(a), unb64(b)) } catch { return false } }

export const phoneDigest = (id, at, what = 'open') => hash('vault/phone', id, at, what)
export const grantDigest = grant => hash('vault/grant', grant.epk, grant.box).then(b64)
export const paperContext = id => ['vault', 'paper', id]

export const askDigest = ({ id, device, at, name, offer }) => hash('vault/ask', id, device, at, name, offer?.commit ?? 'paper')

export function createVaultServer({ store, mail, push, owner, now = Date.now }) {
  // ---------- requests ----------
  const at = id => `requests/${id}`
  const waiting = r => ['pending', 'answered', 'revealed', 'granted', 'released', 'paper'].includes(r.state)
  const alive = r => r && ((waiting(r) && now() - r.at < WAIT) || (r.state === 'open' && now() - r.at < LASTS[r.kind]))

  // A computer that is not registered only reads, and so does one that came in
  // with the paper. The phone may: the paper is how a new one takes over.
  const writes = r => r.state === 'open' && r.kind !== 'borrowed' && (!r.paper || r.kind === 'phone')

  async function request(id) {
    need(REQUEST_ID.test(id))
    const r = await store.get(at(id))
    return alive(r) ? r : refuse('ended', 410)
  }
  // The secret given to whoever asked identifies it from then on.
  async function mine({ id, token }) {
    const r = await request(id)
    need(KEY.test(token ?? '') && equal(await digestOf('token', token), r.token), 'ended', 410)
    return r
  }
  async function move(id, from, change) {
    const ok = await store.update(at(id), r => (alive(r) && from.includes(r.state) ? { ...r, ...change(r) } : undefined))
    need(ok, 'ended', 410)
  }

  async function begin({ id, kind, name, offer = null, state, paper = null }) {
    need(REQUEST_ID.test(id))
    if (offer) need(KEY.test(offer.commit ?? ''))
    const token = b64(random(32))
    const entry = { at: now(), kind, name: text(name, 60) || '?', state, token: await digestOf('token', token), n: 0, ...(offer ? { offer: { commit: offer.commit } } : {}), ...(paper ? { question: paper } : {}) }
    const old = await store.get('requests') ?? {}
    await Promise.all(Object.entries(old).map(([key, r]) => {
      if (now() - r.at > 2 * HOUR) return store.update(at(key), () => null)
      // Only one question at a time on the phone.
      return offer && waiting(r) && r.kind !== 'phone' ? store.update(at(key), cur => (cur && waiting(cur) ? { ...cur, state: 'closed' } : undefined)) : null
    }))
    need(await store.update(at(id), cur => (cur ? undefined : entry)), 'ended', 409)
    if (offer) await push({ kind: 'ask', name: entry.name })
    return { token }
  }

  // With the papers: a question sealed for them, and the answer opens it.
  async function beginPaper(start) {
    const { record } = await space()
    const nonce = random(32)
    const lock = Object.values(record.slots).find(s => s.kind === 'lock')?.lock ?? refuse('missing', 404)
    const out = await begin({ ...start, state: 'paper', paper: await digestOf('paper', start.id, nonce) })
    return { ...out, record, question: await sealTo(lock, b64(nonce), paperContext(start.id)) }
  }
  // Is it the phone of the space? Its signature is for this request and moment.
  async function fromPhone({ id, at: when, sig }, what) {
    need(Math.abs(now() - when) < SKEW, 'clock', 403)
    const pub = await store.get(`${SPACE}/phone`)
    need(pub && await verifyP256(pub, await phoneDigest(id, when, what), sig), 'replaced', 403)
  }

  // Opened for real: any other session ends, and the phone is told.
  async function opened(id, r, paper) {
    await move(id, ['released', 'paper'], () => ({ state: 'open', at: now(), ...(paper ? { paper: true } : {}) }))
    await store.update('releases', () => null)
    const all = await store.get('requests') ?? {}
    await Promise.all(Object.keys(all).filter(key => key !== id).map(key => store.update(at(key), cur => (cur && cur.state !== 'closed' ? { ...cur, state: 'closed' } : undefined))))
    if (r.kind !== 'phone' || paper) await push({ kind: paper ? 'paper' : 'open', name: r.name })
    if (paper) await mail({ to: owner, kind: 'paper', name: r.name })
  }

  // ---------- the space ----------
  async function space() {
    return { record: JSON.parse(await store.get(`${SPACE}/record`) ?? refuse('missing', 404)) }
  }
  async function checkVersion({ record, items = {}, server, doors }, root) {
    need(record?.v === VERSION && record.space === 'vault' && Number.isInteger(record.gen) && Number.isInteger(record.epoch))
    need(JSON.stringify(record).length < 2e6)
    need(KEY.test(root ?? '') && await genuine(record, root), 'tampered', 403)
    need(Object.keys(record.slots).every(id => SHORT_ID.test(id)))
    for (const [id, v] of Object.entries(items)) need(SHORT_ID.test(id) && (v === null || (typeof v === 'string' && v.length < 400000)))
    if (server || doors) {
      const gates = Object.entries(record.slots).filter(([, s]) => s.kind === 'gate').map(([id]) => id)
      need(KEY.test(server ?? '') && gates.length && Object.keys(doors ?? {}).length === gates.length && gates.every(id => KEY.test(doors[id] ?? '')))
    }
  }

  // ---------- limits ----------
  async function count(path, max, lasts) {
    const ok = await store.update(path, c => {
      const fresh = c && now() - c.from < lasts ? c : { n: 0, from: now() }
      return fresh.n < max ? { n: fresh.n + 1, from: fresh.from } : undefined
    })
    need(ok, 'limit', 429)
  }

  const asOwner = user => need(user, 'account', 401)
  const asRecent = user => { asOwner(user); need(user.recent, 'recent', 401) }

  const OPS = {
    // ---------- the account ----------
    async state({ device }, user) {
      asOwner(user)
      const [root, known] = await Promise.all([store.get(`${SPACE}/root`), SHORT_ID.test(device ?? '') ? store.get(`devices/${device}`) : null])
      return { exists: !!root, known: !!known }
    },

    async create({ record, server, doors, root, phone, ...rest }, user) {
      asRecent(user)
      const begun = { id: rest.id, kind: 'phone', name: rest.name, state: 'released' }
      need(server && record?.gen === 1 && record.epoch === 1 && CHIP.test(phone ?? ''))
      await checkVersion({ record, server, doors }, root)
      need(await store.update(SPACE, cur => (cur ? undefined : { record: JSON.stringify(record), server, doors, root, phone })), 'exists', 409)
      const out = await begin(begun)
      await opened(rest.id, { kind: 'phone' }, false)
      return out
    },

    // ---------- who asks ----------
    async code({ email, lang }) {
      const id = b64(random(12))
      if (text(email, 200).toLowerCase() !== owner) return { id }
      await count('limits/hour', MAILS.hour, HOUR)
      await count('limits/day', MAILS.day, 24 * HOUR)
      const code = String(new DataView(random(8).buffer).getBigUint64(0) % 100000000n).padStart(8, '0')
      // Asking for another one retires the previous.
      const entry = { id, at: now(), tries: 0, hash: await digestOf('code', id, code) }
      await store.update('code', () => entry)
      await mail({ to: owner, kind: 'code', code, lang: lang === 'en' ? 'en' : 'es' })
      return { id }
    },

    async enter({ id, mail: codeId, code, name, offer }) {
      need(SHORT_ID.test(codeId ?? ''))
      const given = await digestOf('code', codeId, text(code, 20).replace(/\D/g, ''))
      let found = false
      await store.update('code', c => {
        found = false
        if (!c || c.id !== codeId || now() - c.at > CODE_LASTS || c.tries >= CODE_TRIES) return undefined
        found = equal(c.hash, given)
        return found ? null : { ...c, tries: c.tries + 1 }
      })
      need(found, 'code-wrong', 403)
      const start = { id, kind: 'borrowed', name }
      return offer ? begin({ ...start, offer, state: 'pending' }) : beginPaper(start)
    },

    async ask({ id, device, at: when, sig, name, offer }, user) {
      asOwner(user)
      need(SHORT_ID.test(device ?? ''))
      const known = await store.get(`devices/${device}`)
      need(known, 'retired', 403)
      need(Math.abs(now() - when) < SKEW, 'clock', 403)
      need(verify(known.pub, await askDigest({ id, device, at: when, name, offer }), sig), 'denied', 403)
      const start = { id, kind: 'own', name: known.name }
      return offer ? begin({ ...start, offer, state: 'pending' }) : beginPaper(start)
    },

    async phone({ id, name, paper, ...signed }, user) {
      asRecent(user)
      if (paper) return beginPaper({ id, kind: 'phone', name })
      await fromPhone({ id, ...signed }, 'open')
      const out = await begin({ id, kind: 'phone', name, state: 'granted' })
      return { ...out, ...await space() }
    },

    // ---------- the computer, with its secret ----------
    async poll(body) {
      const { state, answer = null, grant = null } = await mine(body)
      return { state, answer, grant }
    },
    async reveal(body) {
      await mine(body)
      const reveal = small(body.reveal)
      await move(body.id, ['answered'], () => ({ state: 'revealed', reveal }))
      return {}
    },
    async release(body) {
      const r = await mine(body)
      need(r.state === 'granted', 'ended', 410)
      const { record, server, doors } = await store.get(SPACE) ?? refuse('missing', 404)
      const proofs = await Promise.all(Object.values(doors).map(door => proofFor(door, body.id)))
      need(proofs.some(p => equal(p, body.proof)), 'denied', 403)
      await count('releases', RELEASES, HOUR)
      await move(body.id, ['granted'], () => ({ state: 'released', at: now() }))
      return { record: JSON.parse(record), server }
    },
    async opened(body) {
      const r = await mine(body)
      const paper = r.state === 'paper'
      // Renewing is how the others open; this one leaves everything as it was.
      need(paper || (r.kind === 'borrowed' && r.state === 'released'), 'ended', 410)
      need(paper
        ? KEY.test(body.answer ?? '') && equal(await digestOf('paper', body.id, unb64(body.answer)), r.question)
        : await provesOpen(await store.get(`${SPACE}/root`), body.id, body.sig), 'denied', 403)
      await opened(body.id, r, paper)
      return {}
    },

    async save(body) {
      const r = await mine(body)
      const { record, server = null, doors = null, items = {}, phone = null } = body
      const renewal = r.state === 'released' && r.kind !== 'borrowed'
      need(renewal || writes(r), 'read-only', 403)
      // The papers bring in a new phone.
      if (phone !== null) need(CHIP.test(phone) && r.kind === 'phone' && r.paper, 'denied', 403)
      const root = await store.get(`${SPACE}/root`)
      await checkVersion({ record, items, server, doors }, root)
      const ways = waysOf(record)
      let moved = false
      const ok = await store.update(SPACE, cur => {
        moved = false
        if (!cur || cur.root !== root) return undefined
        const was = JSON.parse(cur.record)
        if (r.kind !== 'phone' && ways !== waysOf(was)) { moved = true; return undefined }
        const newKey = record.epoch === was.epoch + 1
        if (record.gen !== was.gen + 1 || (!newKey && record.epoch !== was.epoch) || newKey !== !!server || (renewal && !newKey)) return undefined
        const all = { ...cur.items }
        for (const [id, v] of Object.entries(items)) { if (v === null) delete all[id]; else all[id] = v }
        return { ...cur, record: JSON.stringify(record), items: all, ...(newKey ? { server, doors } : {}), ...(phone ? { phone } : {}) }
      })
      need(!moved, 'phone-only', 403)
      need(ok, 'conflict', 409)
      if (renewal) await opened(body.id, r, false)
      return {}
    },

    async item(body) {
      const r = await mine(body)
      need(r.state === 'open' && SHORT_ID.test(body.item ?? ''), 'ended', 410)
      const sealed = await store.get(`${SPACE}/items/${body.item}`)
      await move(body.id, ['open'], cur => ({ n: (cur.n ?? 0) + 1 }))
      return { sealed: sealed ?? refuse('missing', 404) }
    },
    async all(body) {
      const r = await mine(body)
      need(writes(r), 'read-only', 403)
      const { record, items = {} } = await store.get(SPACE)
      return { record: JSON.parse(record), items }
    },

    async devices(body) {
      const r = await mine(body)
      need(r.state === 'open', 'ended', 410)
      return { devices: Object.entries(await store.get('devices') ?? {}).map(([id, d]) => ({ id, name: d.name, added: d.added })) }
    },
    // The computer opened as a borrowed one and the account is his: it stays.
    // What is open now keeps reading only; writing starts with the next opening,
    // which the phone approves knowing that it is a registered computer.
    async register(body, user) {
      asOwner(user)
      const r = await mine(body)
      need(r.state === 'open' && !r.paper && r.kind !== 'phone', 'ended', 410)
      need(KEY.test(body.pub ?? '') && await provesOpen(await store.get(`${SPACE}/root`), body.id, body.sig), 'denied', 403)
      const device = b64(random(12))
      await store.update(`devices/${device}`, () => ({ pub: body.pub, name: text(body.name, 60) || '?', added: now() }))
      await push({ kind: 'register', name: text(body.name, 60) || '?' })
      return { device }
    },
    async retire(body) {
      const r = await mine(body)
      need(writes(r), 'read-only', 403)
      need(SHORT_ID.test(body.device ?? ''))
      await store.update(`devices/${body.device}`, () => null)
      return {}
    },
    async close(body) {
      await mine(body)
      await store.update(at(body.id), r => (r ? { ...r, state: 'closed' } : undefined))
      return {}
    },

    // ---------- the phone ----------
    async pending(_body, user) {
      asOwner(user)
      const all = Object.entries(await store.get('requests') ?? {}).filter(([, r]) => alive(r) && r.kind !== 'phone')
      const show = ([id, r]) => ({ id, kind: r.kind, name: r.name, at: r.at, n: r.n ?? 0, offer: r.offer ?? null })
      return {
        ask: all.filter(([, r]) => r.state === 'pending').map(show)[0] ?? null,
        open: all.filter(([, r]) => r.state === 'open').map(show)[0] ?? null,
      }
    },
    async answer({ id, answer }, user) {
      asOwner(user)
      need(REQUEST_ID.test(id))
      await move(id, ['pending'], () => ({ state: 'answered', answer: small(answer) }))
      return {}
    },
    async look({ id }, user) {
      asOwner(user)
      const { reveal = null } = await request(id)
      return reveal ? { reveal, ...await space() } : { reveal }
    },
    async grant({ id, grant, ...signed }, user) {
      asOwner(user)
      need(REQUEST_ID.test(id))
      await fromPhone({ id, ...signed }, await grantDigest(small(grant)))
      await move(id, ['revealed'], () => ({ state: 'granted', grant: small(grant) }))
      return {}
    },
    // Says no to a request, or closes a session from the phone.
    async refuse({ id }, user) {
      asOwner(user)
      need(REQUEST_ID.test(id))
      await store.update(at(id), r => (r && r.kind !== 'phone' ? { ...r, state: 'closed' } : undefined))
      return {}
    },
  }

  return async function handle(body, user = null) {
    await ready()
    const op = Object.hasOwn(OPS, body?.op ?? '') ? OPS[body.op] : refuse('format')
    return op(body, user)
  }
}
