import { DB_URL } from '../movies/config.js'

// «Ahora mismo»: the last outing, the last film seen and the best rated song,
// read from what each tool already publishes. Plain fetches, no SDK.
async function read(path, timeoutMs) {
  try {
    const res = await fetch(`${DB_URL}/${path}`, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

// Photos in the collage are taken on outings: the newest one dates the last.
export function lastOuting(photos) {
  const last = Object.values(photos ?? {}).filter(p => p.t).sort((a, b) => b.t - a.t)[0]
  return last ? { at: last.t, photo: last } : null
}

export async function fetchNow(timeoutMs = 6000) {
  const [seen, song, content] = await Promise.all([
    read('movies/items.json?orderBy="seen"&limitToLast=4', timeoutMs),
    read('music/public/best.json', timeoutMs),
    read('content/public.json', timeoutMs),
  ])
  const films = Object.entries(seen ?? {}).map(([id, v]) => ({ id, ...v })).filter(x => x.seen).sort((a, b) => b.seen - a.seen)
  return {
    film: films[0] ?? null,
    films,
    song: song?.t ? song : null,
    outing: content?.updated ? lastOuting(content.photos) : null,
    photos: content?.updated ? content.photos ?? {} : null,
  }
}

export function dayLabel(at, lang) {
  const day = new Date(at).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' })
  return day[0].toUpperCase() + day.slice(1)
}
