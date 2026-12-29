import type { APIRoute } from 'astro'
import { isOwner, preflight, reply } from '../../lib/server/owner'
import { mergeResults, toRecord } from '../../lib/movies/tmdb.js'

export const prerender = false

// Search and details of films and series from TMDB, for the Movies tool only.
// The key never leaves the server.
//   ?q=<title>          films and series that match, in Spanish and English
//   ?id=movie/129       everything the list stores about one of them
const API = 'https://api.themoviedb.org/3'
const token = () => process.env.TMDB_TOKEN || import.meta.env.TMDB_TOKEN

async function tmdb(path: string, params: Record<string, string>) {
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token()}` },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`TMDB ${res.status}`)
  return res.json()
}

export const OPTIONS: APIRoute = () => preflight()

export const GET: APIRoute = async ({ request, url }) => {
  if (!(await isOwner(request))) return reply({ error: 'unauthorized' }, 401)
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120)
  const id = url.searchParams.get('id') ?? ''
  try {
    if (q) {
      const [es, en] = await Promise.all(['es-MX', 'en-US'].map(language =>
        tmdb('/search/multi', { query: q, language, include_adult: 'false' })))
      return reply(mergeResults(es.results, en.results))
    }
    if (/^(movie|tv)\/\d{1,9}$/.test(id)) {
      const data = await tmdb(`/${id}`, { language: 'es-MX', append_to_response: 'videos,translations', include_video_language: 'es,en' })
      return reply(toRecord(id.split('/')[0], data))
    }
    return reply({ error: 'bad request' }, 400)
  } catch (err) {
    console.error('movies:', err)
    return reply({ error: 'unavailable' }, 502)
  }
}
