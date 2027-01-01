import { b64, derive, hash, lockFromP256, random, same, sealTo, openWith, unb64, KeysError } from './crypto.js'

// Approval of a computer from the phone, for the Vault. The server only carries
// the messages. If it (or anyone in between) replaced a public key, the numbers
// on both screens would differ: the computer commits to its key before seeing
// the phone's, so nobody can search for a key that gives the same number.
//
//   computer -> phone   offer   { commit }
//   phone -> computer   answer  { lock, nonce }
//   computer -> phone   reveal  { lock, nonce }
//   phone: the owner types the number shown on the computer, then the fingerprint
//   phone -> computer   grant   the share, sealed for that computer and request
const DIGITS = 6

async function number(id, pc, phone) {
  const n = await derive([await hash('pair', id, pc.lock.alg, pc.lock.pub, pc.nonce, phone.lock.alg, phone.lock.pub, phone.nonce)], 'pair/number', 8)
  return String(new DataView(n.buffer).getBigUint64(0) % BigInt(10 ** DIGITS)).padStart(DIGITS, '0')
}

const commitTo = (id, side) => hash('pair/commit', id, side.lock.alg, side.lock.pub, side.nonce)

export async function startComputer(id) {
  const keys = await lockFromP256()
  const me = { lock: keys.lock, nonce: b64(random(32)) }
  let done = false
  return {
    offer: { commit: b64(await commitTo(id, me)) },
    async reveal(answer) {
      if (done) throw new KeysError('replay')
      done = true
      return { message: me, number: await number(id, me, answer) }
    },
    accept: grant => openWith(keys, grant, ['pair/grant', id]),
  }
}

export async function startPhone(id, offer) {
  const keys = await lockFromP256()
  const me = { lock: keys.lock, nonce: b64(random(32)) }
  let expected = null
  let computer = null
  return {
    answer: me,
    async check(reveal) {
      if (expected) throw new KeysError('replay')
      if (!same(await commitTo(id, reveal), unb64(offer.commit))) throw new KeysError('tampered')
      computer = reveal
      expected = await number(id, reveal, me)
    },
    // One try: a wrong number ends the request. `share` may be a function, so
    // the fingerprint is only asked for once the number is right.
    async grant(typed, share) {
      const ok = expected !== null && String(typed).replace(/\D/g, '') === expected
      expected = null
      if (!ok || !computer) throw new KeysError('number')
      return sealTo(computer.lock, typeof share === 'function' ? await share() : share, ['pair/grant', id])
    },
  }
}
