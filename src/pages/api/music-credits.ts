import type { APIRoute } from 'astro'
import { findCredits } from '../../lib/server/credits'
import { isOwner, preflight, reply } from '../../lib/server/owner'

export const prerender = false

// Proposes the credit of a song for the Music tool:
//   ?title=…&artist=…&duration=<seconds>
export const OPTIONS: APIRoute = () => preflight()

export const GET: APIRoute = async ({ request, url }) => {
  if (!(await isOwner(request))) return reply({ error: 'unauthorized' }, 401)
  const text = (name: string) => (url.searchParams.get(name) ?? '').trim().slice(0, 200)
  if (!text('title') || !text('artist')) return reply({ error: 'bad request' }, 400)
  return reply(await findCredits(text('title'), text('artist'), Number(text('duration')) || 0))
}
