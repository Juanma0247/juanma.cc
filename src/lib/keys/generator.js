import sodium from 'libsodium-wrappers-sumo'

const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!#$%&*+-=?@_.:',
}
const pick = chars => chars[sodium.randombytes_uniform(chars.length)]

// Look-alike characters (l, I, O, 0, 1) are left out. A draw that misses one of
// the chosen sets is thrown away whole, so every position stays uniform.
export function newPassword({ length = 20, digits = true, symbols = true } = {}) {
  const sets = [SETS.lower, SETS.upper, ...(digits ? [SETS.digits] : []), ...(symbols ? [SETS.symbols] : [])]
  const all = sets.join('')
  const size = Math.max(sets.length, Math.min(128, Math.round(length) || 20))
  for (;;) {
    const out = Array.from({ length: size }, () => pick(all)).join('')
    if (sets.every(set => [...out].some(ch => set.includes(ch)))) return out
  }
}
