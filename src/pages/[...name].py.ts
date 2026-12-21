import type { APIRoute } from 'astro'
import { FIREBASE_CONFIG, MAIN_ID, PATHS, resolveId } from '../lib/library/config.js'
import bundled from '../data/library/juanma.py?raw'

export const prerender = false

// The saved copy is read from the Realtime Database (public read for
// library/files) and kept a few seconds in memory, so an edit made in
// /space/library is what the next request gets. The bundled file is the
// fallback when the database has no copy yet or cannot be reached.
const TTL = 5000
const cache = new Map<string, { at: number; content: string | null }>()

async function load(id: string): Promise<string | null> {
  const hit = cache.get(id)
  if (hit && Date.now() - hit.at < TTL) return hit.content
  let content: string | null = null
  try {
    const res = await fetch(`${FIREBASE_CONFIG.databaseURL}/${PATHS.files}/${id}/content.json`, { signal: AbortSignal.timeout(4000) })
    if (res.ok) {
      const value = await res.json()
      if (typeof value === 'string') content = value
    }
  } catch {
    if (hit) return hit.content
  }
  if (content === null && id === MAIN_ID) content = bundled
  cache.set(id, { at: Date.now(), content })
  return content
}

function etagOf(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return `"${(h >>> 0).toString(16)}-${text.length.toString(16)}"`
}

export const GET: APIRoute = async ({ params, request }) => {
  const id = resolveId(params.name)
  const content = id ? await load(id) : null
  if (content === null) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  const etag = etagOf(content)
  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'ETag': etag,
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff',
  }
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
  return new Response(content, { headers })
}

export const HEAD = GET
