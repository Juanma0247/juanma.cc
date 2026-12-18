const ONES = {
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
  es: ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve'],
}
const TENS = {
  en: ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
  es: ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'],
}
const ES_HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']
const ES_TWENTIES = ['veinte', 'veintiuno', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco', 'veintiseis', 'veintisiete', 'veintiocho', 'veintinueve']

function under1000(n, lang) {
  const words = []
  const h = Math.floor(n / 100)
  const r = n % 100
  if (h) {
    if (lang === 'es') words.push(n === 100 ? 'cien' : ES_HUNDREDS[h])
    else words.push(ONES.en[h], 'hundred')
  }
  if (r) {
    if (r < 20) words.push(ONES[lang][r])
    else if (lang === 'es' && r < 30) words.push(ES_TWENTIES[r - 20])
    else {
      const t = TENS[lang][Math.floor(r / 10)]
      const o = r % 10
      if (!o) words.push(t)
      else if (lang === 'es') words.push(t, 'y', ONES.es[o])
      else words.push(t, ONES.en[o])
    }
  }
  return words
}

export function numberToWords(n, lang = 'en') {
  n = Math.floor(Math.abs(n))
  if (n === 0) return ONES[lang][0]
  if (n >= 1e9) return String(n).split('').map(d => ONES[lang][+d]).join(' ')
  const words = []
  const millions = Math.floor(n / 1e6)
  const thousands = Math.floor((n % 1e6) / 1000)
  const rest = n % 1000
  if (millions) {
    if (lang === 'es') words.push(...(millions === 1 ? ['un', 'millon'] : [...under1000(millions, lang), 'millones']))
    else words.push(...under1000(millions, lang), 'million')
  }
  if (thousands) {
    if (lang === 'es') words.push(...(thousands === 1 ? ['mil'] : [...under1000(thousands, lang), 'mil']))
    else words.push(...under1000(thousands, lang), 'thousand')
  }
  if (rest) words.push(...under1000(rest, lang))
  return words.join(' ')
}

// Long digit runs (years, phone-like numbers) read better digit by digit only when they start with 0.
function spellNumbers(s, lang) {
  return s.replace(/\d+/g, m => ' ' + (m.length > 1 && m[0] === '0'
    ? m.split('').map(d => ONES[lang][+d]).join(' ')
    : numberToWords(parseInt(m, 10), lang)) + ' ')
}

export function stripAccents(s) {
  return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[æÆ]/g, 'ae').replace(/[øØ]/g, 'o').replace(/[łŁ]/g, 'l')
}

// Song names keep only A-Z letters and spaces, numbers spelled out, sentence case.
export function normalizeTitle(raw, lang = 'en') {
  let s = stripAccents(raw)
  s = s.replace(/\.(mp3|m4a|aac|ogg|flac|wav|webm|opus)$/i, '')
  s = s.replace(/['’`´]/g, '')
  s = s.replace(/&/g, lang === 'es' ? ' y ' : ' and ')
  s = spellNumbers(s, lang)
  s = s.replace(/[^A-Za-z]+/g, ' ').trim().replace(/\s+/g, ' ').toLowerCase()
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

export function isValidTitle(s) {
  return /^[A-Z][a-z]*( [a-z]+)*$/.test(s || '')
}

// Strips the usual YouTube and release noise from a tag title before normalizing it.
export function cleanTagTitle(title, artist = '') {
  let s = title || ''
  s = s.replace(/\((official|video|lyric|audio|letra|remaster|remastered|hd|4k|explicit|sub)[^)]*\)/gi, ' ')
  s = s.replace(/\[(official|video|lyric|audio|letra|remaster|remastered|hd|4k|explicit|sub)[^\]]*\]/gi, ' ')
  s = s.replace(/\b(official (music )?video|lyric video|lyrics?|letra|video oficial|videoclip oficial)\b/gi, ' ')
  let stripped = false
  if (artist) {
    const a = artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const before = s
    s = s.replace(new RegExp(`^\\s*${a}\\s*[-–—:]\\s*`, 'i'), '')
    stripped = s !== before
  }
  s = s.replace(/^[\s\-–—|:]+|[\s\-–—|:]+$/g, '')
  const dash = s.split(/\s[-–—|]\s/).map(x => x.trim()).filter(Boolean)
  if (dash.length > 1) s = stripped ? dash[0] : dash[1]
  return s.trim()
}

// Several artists are typed with ";" in the upload form.
export function splitArtists(value) {
  return String(value || '')
    .split(/\s*;\s*|\s+(?:feat\.?|ft\.?|featuring)\s+/i)
    .map(a => a.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

// ID3v2.4 keeps each artist apart; Windows writes ID3v2.3 as one value joined by "/".
// A slash stays inside names like AC/DC (short parts on both sides) or Axwell /\ Ingrosso.
export function splitTagArtists(values) {
  const list = (values || []).filter(Boolean)
  if (list.length !== 1) return list.flatMap(splitArtists)
  return splitArtists(list[0]).flatMap(splitSlash).map(a => a.trim()).filter(Boolean)
}

function splitSlash(value) {
  const parts = value.split('/')
  const out = [parts[0]]
  for (let i = 1; i < parts.length; i++) {
    const left = out[out.length - 1]
    const right = parts[i]
    const leftWord = left.trim().split(/\s+/).pop() || ''
    const rightWord = right.trim().split(/\s+/)[0] || ''
    const keep = right.startsWith('\\') || (!/\s$/.test(left) && !/^\s/.test(right) && leftWord.length <= 2 && rightWord.length <= 2)
    if (keep) out[out.length - 1] = left + '/' + right
    else out.push(right)
  }
  return out
}

// Spelling-insensitive key used to unify the same artist written in different ways.
export function artistKey(name) {
  return stripAccents(name).toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\d+/g, m => numberToWords(parseInt(m, 10), 'en'))
    .replace(/[^a-z0-9]+/g, '')
}
