import { stripAccents, numberToWords } from './names.js'

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

// Numbers fold to words; "digits" mode reads them one by one (911 → nine one one).
export function fold(s, digits = false) {
  return stripAccents(String(s || '')).toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/\d+/g, m => ' ' + (digits ? m.split('').map(d => DIGITS[+d]).join(' ') : numberToWords(parseInt(m, 10), 'en')) + ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Optimal string alignment distance with an early exit once it passes max.
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const prev2 = new Array(b.length + 1)
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j]
    prev = cur
  }
  return prev[b.length]
}

function isSubsequence(q, w) {
  let i = 0
  for (let j = 0; j < w.length && i < q.length; j++) if (w[j] === q[i]) i++
  return i === q.length
}

function wordScore(q, w) {
  if (w === q) return 1
  if (w.startsWith(q)) return 0.92 - Math.min(0.12, (w.length - q.length) * 0.01)
  if (q.length >= 2 && w.includes(q)) return 0.55
  if (q.length >= 4) {
    const max = q.length >= 7 ? 2 : 1
    const head = w.slice(0, q.length)
    const d = Math.min(distance(q, w, max), distance(q, head, max))
    if (d <= max) return d === 1 ? 0.62 : 0.48
  }
  if (q.length >= 3 && q[0] === w[0] && isSubsequence(q, w)) return 0.4
  return 0
}

function fieldScore(q, field, compact = true) {
  let best = 0
  for (const w of field.words) {
    const s = wordScore(q, w)
    if (s > best) best = s
    if (best === 1) break
  }
  if (compact && best < 0.8 && q.length >= 4 && field.compact.includes(q)) best = Math.max(best, 0.8)
  return best
}

const FIELD_WEIGHT = { title: 1, artist: 0.9, album: 0.45 }

function prepField(text) {
  const f = fold(text)
  const words = f ? f.split(' ') : []
  return { text: f, words, compact: words.join(''), initials: words.map(w => w[0]).join('') }
}

export function buildIndex(tracks) {
  return tracks.map(t => ({
    t,
    title: prepField(t.title),
    artist: prepField((t.artists || [t.artist]).join(' ')),
    album: prepField(t.album),
  }))
}

// Supports "exact phrase", -exclude, artist:/a:, title:/t:, album:/al: and /regex/.
export function parseQuery(raw, digits = false) {
  const out = { terms: [], phrases: [], exclude: [], fields: [], regex: null }
  let s = String(raw || '')
  const re = s.match(/\/(.+)\/([a-z]*)/)
  if (re) {
    try { out.regex = new RegExp(re[1], re[2].includes('i') ? re[2] : re[2] + 'i') } catch {}
    s = s.replace(re[0], ' ')
  }
  s = s.replace(/(\b(?:artist|a|title|t|album|al):)\s*"([^"]+)"|(\b(?:artist|a|title|t|album|al):)(\S+)/gi, (_, k1, v1, k2, v2) => {
    const key = (k1 || k2).toLowerCase().replace(':', '')
    const field = key === 'a' || key === 'artist' ? 'artist' : key === 't' || key === 'title' ? 'title' : 'album'
    out.fields.push({ field, value: fold(v1 || v2, digits) })
    return ' '
  })
  s = s.replace(/(^|\s)-(?:"([^"]+)"|(\S+))/g, (_, sp, a, b) => { out.exclude.push(fold(a || b, digits)); return ' ' })
  s = s.replace(/"([^"]+)"/g, (_, a) => { out.phrases.push(fold(a, digits)); return ' ' })
  out.terms = fold(s, digits).split(' ').filter(Boolean)
  return out
}

export function search(index, raw, opts = {}) {
  if (!/\d/.test(raw || '')) return searchOnce(index, raw, opts)
  const best = new Map()
  for (const r of [...searchOnce(index, raw, opts, false), ...searchOnce(index, raw, opts, true)]) {
    const prev = best.get(r.track)
    if (!prev || prev.score < r.score) best.set(r.track, r)
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title)).slice(0, opts.limit || 200)
}

function searchOnce(index, raw, { limit = 200 } = {}, digits = false) {
  const q = parseQuery(raw, digits)
  if (!q.terms.length && !q.phrases.length && !q.fields.length && !q.regex) return []
  const joined = q.terms.join(' ')
  const compactQuery = q.terms.join('')
  const results = []
  for (const e of index) {
    const all = `${e.title.text} ${e.artist.text} ${e.album.text}`
    if (q.exclude.some(x => x && all.includes(x))) continue
    if (q.phrases.some(p => !all.includes(p))) continue
    if (q.fields.some(f => !f.value.split(' ').every(v => fieldScore(v, e[f.field], false) >= 0.6))) continue
    if (q.regex && !q.regex.test(`${e.t.title} ${(e.t.artists || []).join(' ')} ${e.t.album || ''}`)) continue
    let score = q.phrases.length || q.fields.length || q.regex ? 0.6 : 0
    if (q.terms.length) {
      let sum = 0
      let missing = 0
      for (const term of q.terms) {
        let best = 0
        for (const f of ['title', 'artist', 'album']) {
          const s = fieldScore(term, e[f]) * FIELD_WEIGHT[f]
          if (s > best) best = s
        }
        if (!best) missing++
        sum += best
      }
      // Acronyms like "bry" or "tote" for "Total eclipse of the heart".
      let acronym = 0
      if (q.terms.length === 1 && compactQuery.length >= 2) {
        if (e.title.initials.startsWith(compactQuery)) acronym = 0.75
        else if (e.artist.initials.startsWith(compactQuery) && compactQuery.length >= 2) acronym = 0.55
      }
      if (missing && !acronym) {
        if (q.terms.length < 3 || missing > Math.floor(q.terms.length / 3)) continue
      }
      score = Math.max(score, sum / q.terms.length, acronym)
      if (e.title.text === joined) score += 0.6
      else if (e.title.text.startsWith(joined)) score += 0.35
      else if (e.title.text.includes(joined) || e.artist.text.includes(joined)) score += 0.2
      if (compactQuery.length >= 4 && e.title.compact.includes(compactQuery)) score += 0.15
    }
    results.push({ track: e.t, score })
  }
  results.sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title))
  const floor = (results[0]?.score || 0) * 0.5
  return results.filter(r => r.score >= floor).slice(0, limit)
}

export function searchArtists(artists, raw) {
  const q = parseQuery(raw)
  if (!q.terms.length) return []
  const out = []
  for (const a of artists) {
    const f = prepField(a.name)
    let sum = 0
    let ok = true
    for (const term of q.terms) {
      const s = fieldScore(term, f)
      if (!s) { ok = false; break }
      sum += s
    }
    if (!ok && !(q.terms.length === 1 && f.initials.startsWith(q.terms[0]) && q.terms[0].length >= 2)) continue
    out.push({ artist: a, score: ok ? sum / q.terms.length : 0.6 })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8)
}
