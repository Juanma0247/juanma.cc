import { DB_URL, toItems, topOf } from '../movies/config.js'

// What the hobby cards show: the first titles of both Top 10, the best rated
// song and the photos, read from what each tool already publishes. Plain fetches, no SDK.
async function read(path, timeoutMs) {
  try {
    const res = await fetch(`${DB_URL}/${path}`, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

// Half films, half series; if one list is short, the other fills its place.
function half(items, max = 4) {
  const films = topOf(items, 'movie')
  const series = topOf(items, 'tv')
  const n = Math.max(max / 2, max - series.length)
  const picked = films.slice(0, n)
  return [...picked, ...series.slice(0, max - picked.length)]
}

export async function fetchNow(timeoutMs = 6000) {
  const [top, song, content] = await Promise.all([
    read('movies/items.json?orderBy="top"&startAt=1', timeoutMs),
    read('music/public/best.json', timeoutMs),
    read('content/public.json', timeoutMs),
  ])
  return {
    films: half(toItems(top ?? {})),
    song: song?.t ? song : null,
    photos: content?.updated ? content.photos ?? {} : null,
  }
}
