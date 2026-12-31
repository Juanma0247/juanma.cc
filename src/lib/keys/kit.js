import { KeysError, b64, derive, hash, lockFromSecret, random, stretch, unb64, wipe } from './crypto.js'

// Paper kits. Codes use Crockford base32 (no I, L, O or U) in groups of five
// with a checksum, so a misread character is noticed before trying to open.
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CHECK = 3

async function toCode(bytes) {
  const full = new Uint8Array([...bytes, ...(await hash('kit', bytes)).subarray(0, CHECK)])
  let bits = 0, n = 0, out = ''
  for (const byte of full) {
    n = (n << 8) | byte; bits += 8
    while (bits >= 5) { bits -= 5; out += ABC[(n >> bits) & 31] }
    n &= (1 << bits) - 1
  }
  if (bits) out += ABC[(n << (5 - bits)) & 31]
  return out.match(/.{1,5}/g).join('-')
}

async function fromCode(text, length = 32) {
  const chars = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  const out = []
  let bits = 0, n = 0
  for (const c of chars) {
    const v = ABC.indexOf(c)
    if (v < 0) throw new KeysError('code')
    n = (n << 5) | v; bits += 5
    if (bits >= 8) { bits -= 8; out.push((n >> bits) & 255); n &= (1 << bits) - 1 }
  }
  const bytes = Uint8Array.from(out.slice(0, length))
  const check = (await hash('kit', bytes)).subarray(0, CHECK)
  if (out.length !== length + CHECK || check.some((v, i) => v !== out[length + i])) throw new KeysError('code')
  return bytes
}

// Quick space: phrase + secret key on paper. Neither opens anything alone.
export async function newSecretKey() { return toCode(random(32)) }
export async function quickOwner(phrase, code, kdf) {
  const secret = await fromCode(code)
  const stretched = stretch(phrase, kdf)
  const seed = await derive([stretched, secret], 'kit/quick')
  const owner = lockFromSecret(seed)
  wipe(secret, stretched)
  return owner
}

// Vault: one key split in two halves kept in different places. Each half by
// itself is random data and says nothing about the key.
export async function newHalves() {
  const key = random(32)
  const a = random(32)
  const b = key.map((v, i) => v ^ a[i])
  return { a: await toCode(a), b: await toCode(b), owner: lockFromSecret(key) }
}
export async function halvesOwner(codeA, codeB) {
  const [a, b] = await Promise.all([fromCode(codeA), fromCode(codeB)])
  return lockFromSecret(a.map((v, i) => v ^ b[i]))
}
