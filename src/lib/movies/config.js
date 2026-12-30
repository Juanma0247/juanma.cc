// Films and series. Free of Firebase imports, so the public page reads the
// lists with a plain fetch.
//
// movies/items/<id>    m129 (film) or t1396 (series): k, es, en, y (year),
//                      d (release date, YYYY-MM-DD), p (poster),
//                      seen (time it was marked as seen), rec (recommended),
//                      top (place in the top 10 of its kind), added
// movies/details/<id>  es, en (synopsis), ves, ven (YouTube trailer), at
// Without `seen` it is on the «to watch» list.
export const PATHS = { items: 'movies/items', details: 'movies/details' }
export const DB_URL = 'https://juamdg-default-rtdb.firebaseio.com'
export const TOP = 10
export const KINDS = ['movie', 'tv']
export const LISTS = ['rec', 'seen', 'watch']

export const poster = (item, w = 342) => (item?.p ? `https://image.tmdb.org/t/p/w${w}${item.p}` : '')
export const posterSet = item => (item?.p ? [185, 342, 500].map(w => `${poster(item, w)} ${w}w`).join(', ') : '')
export const tmdbUrl = id => `https://www.themoviedb.org/${id[0] === 't' ? 'tv' : 'movie'}/${id.slice(1)}`

export const toItems = obj => Object.entries(obj ?? {}).filter(([, v]) => v?.k).map(([id, v]) => ({ id, ...v }))
// Newest release first; without a date, at the end.
const released = x => x.d || x.y || ''
const recent = (a, b) => released(b).localeCompare(released(a)) || (b.added || 0) - (a.added || 0)

export function listOf(items, list) {
  if (list === 'watch') return items.filter(x => !x.seen).sort(recent)
  if (list === 'rec') return items.filter(x => x.rec).sort(recent)
  return items.filter(x => x.seen).sort(recent)
}

export const topOf = (items, kind) => items.filter(x => x.k === kind && x.top).sort((a, b) => a.top - b.top).slice(0, TOP)

async function read(path, timeoutMs) {
  try {
    const res = await fetch(`${DB_URL}/${path}.json`, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
    return res.ok ? await res.json() : undefined
  } catch {
    return undefined
  }
}

// undefined when it could not be read (null means there is nothing yet).
export const fetchItems = (timeoutMs = 6000) => read(PATHS.items, timeoutMs)
export const fetchDetail = (id, timeoutMs = 6000) => read(`${PATHS.details}/${id}`, timeoutMs)
