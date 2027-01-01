import sodium from 'libsodium-wrappers-sumo'
import { WORDS } from './words.js'

// Cryptographic building blocks of Keys. Nothing here talks to the network or
// stores anything. Algorithms come from libsodium and WebCrypto; this file only
// decides how they are combined, and every ciphertext is bound to a context
// (space, item, version) so the server cannot swap or replay pieces.
export const PROTOCOL = 'juanma-keys/v1'

// Below this floor a stored setting is refused: the server must not be able to
// make the phrase cheaper to guess.
export const KDF_FLOOR = { m: 128, t: 3 }
export const KDF_CEIL = { m: 1024, t: 10 }

const PAD_BLOCK = 256
const enc = new TextEncoder()
const dec = new TextDecoder('utf-8', { fatal: true })

export class KeysError extends Error {
  constructor(code) { super(code); this.name = 'KeysError'; this.code = code }
}
const fail = code => { throw new KeysError(code) }

export const ready = () => sodium.ready
export const random = n => sodium.randombytes_buf(n)
export const b64 = bytes => sodium.to_base64(bytes, sodium.base64_variants.URLSAFE_NO_PADDING)
export function unb64(text) {
  if (typeof text !== 'string') fail('format')
  try { return sodium.from_base64(text, sodium.base64_variants.URLSAFE_NO_PADDING) } catch { return fail('format') }
}
export const wipe = (...arrays) => arrays.forEach(a => a instanceof Uint8Array && a.fill(0))
export const same = (a, b) => a.length === b.length && sodium.memcmp(a, b)

// Length-prefixed, so ['ab','c'] and ['a','bc'] never encode alike.
export function encode(...parts) {
  const chunks = parts.map(p => (p instanceof Uint8Array ? p : enc.encode(String(p))))
  const out = new Uint8Array(chunks.reduce((n, c) => n + 4 + c.length, 0))
  const view = new DataView(out.buffer)
  let at = 0
  for (const c of chunks) { view.setUint32(at, c.length); out.set(c, at + 4); at += 4 + c.length }
  return out
}

export async function hash(...parts) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encode(PROTOCOL, ...parts)))
}

export async function derive(secrets, purpose, length = 32) {
  const input = encode(...secrets)
  const key = await crypto.subtle.importKey('raw', input, 'HKDF', false, ['deriveBits'])
  wipe(input)
  const info = encode(PROTOCOL, purpose)
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info }, key, length * 8))
}

// ---------- phrase ----------
const plain = word => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const BY_PREFIX = new Map(WORDS.map(w => [plain(w).slice(0, 4), w]))

export function newPhrase(count) {
  return Array.from({ length: count }, () => WORDS[sodium.randombytes_uniform(WORDS.length)]).join(' ')
}

// Accents, capitals and extra spaces do not matter, and the first four letters
// of a word are enough. A word outside the list is reported right away.
export function readPhrase(text) {
  const typed = String(text).trim().split(/[\s,.-]+/).filter(Boolean).map(plain)
  if (!typed.length) fail('phrase-empty')
  return typed.map(w => {
    const hit = BY_PREFIX.get(w.slice(0, 4))
    if (!hit || (w.length !== 4 && plain(hit) !== w)) fail('phrase-word')
    return hit
  }).join(' ')
}

export function newKdf(m = KDF_FLOOR.m, t = KDF_FLOOR.t) {
  return checkKdf({ alg: 'argon2id', m, t, salt: b64(random(16)) })
}

export function checkKdf(kdf) {
  const ok = kdf?.alg === 'argon2id'
    && Number.isInteger(kdf.m) && kdf.m >= KDF_FLOOR.m && kdf.m <= KDF_CEIL.m
    && Number.isInteger(kdf.t) && kdf.t >= KDF_FLOOR.t && kdf.t <= KDF_CEIL.t
    && unb64(kdf.salt).length === 16
  if (!ok) fail('weak-kdf')
  return kdf
}

export function stretch(phrase, kdf) {
  checkKdf(kdf)
  return sodium.crypto_pwhash(32, enc.encode(readPhrase(phrase)), unb64(kdf.salt), kdf.t, kdf.m * 1048576, sodium.crypto_pwhash_ALG_ARGON2ID13)
}

// ---------- sealed boxes with a shared key ----------
// XChaCha20-Poly1305 with a random nonce. The message key and a commitment come
// from HKDF over the key and the nonce, so one ciphertext opens with one key only.
export async function seal(key, value, context) {
  if (key?.length !== 32) fail('key')
  const nonce = random(24)
  const keys = await derive([key, nonce], 'seal', 64)
  const data = sodium.pad(enc.encode(JSON.stringify(value)), PAD_BLOCK)
  const box = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(data, encode(PROTOCOL, ...context), null, nonce, keys.subarray(0, 32))
  const raw = new Uint8Array(56 + box.length)
  raw.set(nonce); raw.set(keys.subarray(32), 24); raw.set(box, 56)
  const out = b64(raw)
  wipe(data, keys)
  return out
}

export async function open(key, sealed, context) {
  if (key?.length !== 32) fail('key')
  const raw = unb64(sealed)
  if (raw.length < 24 + 32 + 16) fail('format')
  const nonce = raw.subarray(0, 24)
  const keys = await derive([key, nonce], 'seal', 64)
  if (!same(keys.subarray(32), raw.subarray(24, 56))) { wipe(keys); fail('tampered') }
  let data
  try {
    data = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, raw.subarray(56), encode(PROTOCOL, ...context), nonce, keys.subarray(0, 32))
  } catch { return fail('tampered') } finally { wipe(keys) }
  const value = JSON.parse(dec.decode(sodium.unpad(data, PAD_BLOCK)))
  wipe(data)
  return value
}

// ---------- sealed boxes for a device ----------
// Every device or paper kit has a public lock. Two kinds of private key:
//   x25519  derived from 32 secret bytes (Windows Hello, paper kit)
//   p256    lives in the phone's secure chip, which only answers `agree(epk)`
const P256 = { name: 'ECDH', namedCurve: 'P-256' }

export function lockFromSecret(secret) {
  if (secret?.length !== 32) fail('key')
  const pair = sodium.crypto_box_seed_keypair(secret)
  return {
    lock: { alg: 'x25519', pub: b64(pair.publicKey) },
    agree: async epk => sodium.crypto_scalarmult(pair.privateKey, epk),
    // Lets the owner of this secret recognize the real space (see space.js).
    anchorKey: () => derive([secret], 'anchor'),
    wipe: () => wipe(pair.privateKey),
  }
}

// ---------- signatures ----------
export function newSigner(seed = random(32)) {
  const pair = sodium.crypto_sign_seed_keypair(seed)
  const out = { seed: b64(seed), pub: b64(pair.publicKey) }
  wipe(pair.privateKey)
  return out
}
export function sign(seed, digest) {
  const pair = sodium.crypto_sign_seed_keypair(unb64(seed))
  const sig = b64(sodium.crypto_sign_detached(digest, pair.privateKey))
  wipe(pair.privateKey)
  return sig
}
export function verify(pub, digest, sig) {
  try { return sodium.crypto_sign_verify_detached(unb64(sig), digest, unb64(pub)) } catch { return false }
}

// The phone signs with another key of its chip, so the server knows it is there.
export async function verifyP256(pub, digest, sig) {
  try {
    const key = await crypto.subtle.importKey('raw', unb64(pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64(sig), digest)
  } catch { return false }
}

export async function lockFromP256(pair = null) {
  const keys = pair ?? await crypto.subtle.generateKey(P256, false, ['deriveBits'])
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey))
  return { lock: { alg: 'p256', pub: b64(pub) }, agree: epk => agreeP256(keys.privateKey, epk), wipe() {} }
}

async function agreeP256(privateKey, pub) {
  try {
    const key = await crypto.subtle.importKey('raw', pub, P256, false, [])
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: key }, privateKey, 256))
  } catch { return fail('tampered') }
}

export async function sealTo(lock, value, context) {
  const pub = unb64(lock.pub)
  let epk, shared
  if (lock.alg === 'x25519') {
    const pair = sodium.crypto_box_keypair()
    epk = pair.publicKey
    try { shared = sodium.crypto_scalarmult(pair.privateKey, pub) } catch { fail('tampered') }
    wipe(pair.privateKey)
  } else if (lock.alg === 'p256') {
    const pair = await crypto.subtle.generateKey(P256, false, ['deriveBits'])
    epk = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
    shared = await agreeP256(pair.privateKey, pub)
  } else fail('format')
  const key = await derive([shared, epk, pub], `lock/${lock.alg}`)
  const box = await seal(key, value, context)
  wipe(shared, key)
  return { epk: b64(epk), box }
}

export async function openWith(owner, sealed, context) {
  const epk = unb64(sealed?.epk)
  let shared
  try { shared = await owner.agree(epk) } catch (err) { throw err instanceof KeysError ? err : new KeysError('denied') }
  const key = await derive([shared, epk, unb64(owner.lock.pub)], `lock/${owner.lock.alg}`)
  try { return await open(key, sealed.box, context) } finally { wipe(shared, key) }
}
