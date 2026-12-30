import { DB_URL } from '../movies/config.js'

// What the hobby cards show: the last films seen, the best rated song and the
// photos, read from what each tool already publishes. Plain fetches, no SDK.
async function read(path, timeoutMs) {
  try {
    const res = await fetch(`${DB_URL}/${path}`, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export async function fetchNow(timeoutMs = 6000) {
  const [seen, song, content] = await Promise.all([
    read('movies/items.json?orderBy="seen"&limitToLast=4', timeoutMs),
    read('music/public/best.json', timeoutMs),
    read('content/public.json', timeoutMs),
  ])
  const films = Object.entries(seen ?? {}).map(([id, v]) => ({ id, ...v })).filter(x => x.seen).sort((a, b) => b.seen - a.seen)
  return {
    films,
    song: song?.t ? song : null,
    photos: content?.updated ? content.photos ?? {} : null,
  }
}
