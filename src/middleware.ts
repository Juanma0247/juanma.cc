import { defineMiddleware } from 'astro:middleware'
import { renderSpanish } from './lib/i18n/prerender'

// Every HTML page leaves the server already in Spanish (the default language).
export const onRequest = defineMiddleware(async (_ctx, next) => {
  const res = await next()
  if (!res.headers.get('content-type')?.includes('text/html') || !res.body) return res
  const html = renderSpanish(await res.text())
  return new Response(html, { status: res.status, statusText: res.statusText, headers: res.headers })
})
