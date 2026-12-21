// juanma.cc service worker: repeat visits open instantly and work offline.
//
// - Pages: served from cache at once and refreshed in the background
//   (stale-while-revalidate), so the next visit shows the latest version.
// - /_astro/* and /i18n/* (content-hashed): cache first, they never change.
// - Other same-origin files (/img, /font, /js…): stale-while-revalidate.
// - /space (Notes), the Python library (*.py, edited live) and anything
//   cross-origin are left to the network.
//
// Bump VERSION to drop every cache. To retire the worker, replace this file
// with one that calls self.registration.unregister().

const VERSION = 'v2'
const PAGES = `jm-pages-${VERSION}`
const ASSETS = `jm-assets-${VERSION}`
const STATIC = `jm-static-${VERSION}`
const LIMITS = { [PAGES]: 80, [ASSETS]: 400, [STATIC]: 200 }

// Only pages actually visited are kept, together with the hashed files they
// loaded, so a cached page never points to build files that no longer exist.
self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([PAGES, ASSETS, STATIC])
    for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key)
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})

function cacheable(res) {
  return res && res.ok && res.type === 'basic' && !res.redirected
}

async function trim(name) {
  const cache = await caches.open(name)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - LIMITS[name]; i++) await cache.delete(keys[i])
}

async function store(name, request, res) {
  const cache = await caches.open(name)
  await cache.put(request, res)
  await trim(name)
}

async function page(event) {
  const { request } = event
  const cache = await caches.open(PAGES)
  const cached = await cache.match(request, { ignoreVary: true })
  const network = (async () => {
    const res = (await event.preloadResponse) || (await fetch(request))
    if (cacheable(res)) await store(PAGES, request, res.clone())
    return res
  })()
  if (cached) {
    event.waitUntil(network.catch(() => {}))
    return cached
  }
  try {
    return await network
  } catch {
    return (await cache.match('/', { ignoreVary: true })) || offline()
  }
}

async function cacheFirst(event, name) {
  const cache = await caches.open(name)
  const cached = await cache.match(event.request, { ignoreVary: true })
  if (cached) return cached
  const res = await fetch(event.request)
  if (cacheable(res)) event.waitUntil(store(name, event.request, res.clone()))
  return res
}

async function staleWhileRevalidate(event, name) {
  const cache = await caches.open(name)
  const cached = await cache.match(event.request, { ignoreVary: true })
  const network = fetch(event.request).then(async res => {
    if (cacheable(res)) await store(name, event.request, res.clone())
    return res
  })
  if (cached) {
    event.waitUntil(network.catch(() => {}))
    return cached
  }
  return network
}

function offline() {
  return new Response(
    '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>juanma.cc</title>' +
    '<body style="font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#000;color:#fff;text-align:center">' +
    '<p>Sin conexión. Esta página aún no está guardada en el dispositivo.<br><span style="opacity:.6">Offline. This page has not been saved on this device yet.</span></p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  )
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js' || url.pathname.startsWith('/space') || url.pathname.endsWith('.py')) return

  if (request.mode === 'navigate') return event.respondWith(page(event))
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/i18n/')) return event.respondWith(cacheFirst(event, ASSETS))
  event.respondWith(staleWhileRevalidate(event, STATIC))
})
