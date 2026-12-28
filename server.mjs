// Production server: serves the prerendered site from dist/client with
// precompressed files (Brotli / gzip, made by scripts/precompress.mjs) and
// browser-friendly caching; anything else (redirects, on-demand routes) goes
// to Astro's handler, compressed on the fly.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import compression from 'compression'
import { handler as astro } from './dist/server/entry.mjs'

const ROOT = fileURLToPath(new URL('./dist/client/', import.meta.url))
const PORT = Number(process.env.PORT) || 8080
const HOST = process.env.HOST || '0.0.0.0'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.r': 'text/plain; charset=utf-8',
  '.vcf': 'text/vcard; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.apk': 'application/vnd.android.package-archive',
  '.webmanifest': 'application/manifest+json',
}

const DAY = 86400

// Hashed build output never changes: cache forever. HTML is fresh for a minute
// and then served from cache while revalidating in the background, so a repeat
// visit never waits on the network. Unhashed public files get long lifetimes
// sized to how often they change (scripts change with deploys, images rarely).
function cacheControl(path) {
  if (path === '/sw.js') return 'no-cache'
  if (path.startsWith('/_astro/') || path.startsWith('/i18n/') || path.startsWith('/vendor/')) return 'public, max-age=31536000, immutable'
  if (path.endsWith('.html')) return `public, max-age=60, s-maxage=300, stale-while-revalidate=${7 * DAY}`
  if (path.startsWith('/js/') || path.startsWith('/scripts/')) return `public, max-age=600, stale-while-revalidate=${7 * DAY}`
  if (path.startsWith('/font/')) return `public, max-age=${30 * DAY}, stale-while-revalidate=${90 * DAY}`
  return `public, max-age=${7 * DAY}, stale-while-revalidate=${30 * DAY}`
}

function statFile(file) {
  try {
    const st = statSync(file)
    return st.isFile() ? st : null
  } catch {
    return null
  }
}

// Map a URL path to a file under dist/client (directory routes → index.html).
function resolveFile(pathname) {
  let decoded
  try { decoded = decodeURIComponent(pathname) } catch { return null }
  const safe = normalize(decoded).replace(/^([/\\])+/, '')
  const base = join(ROOT, safe)
  if (!base.startsWith(ROOT)) return null
  const candidates = extname(safe) ? [base] : [join(base, 'index.html'), `${base}.html`, base]
  for (const file of candidates) {
    const st = statFile(file)
    if (st) return { file, st, rel: '/' + file.slice(ROOT.length).split(sep).join('/') }
  }
  return null
}

function pickEncoding(req, file) {
  const accept = String(req.headers['accept-encoding'] || '')
  if (/\bbr\b/.test(accept)) {
    const st = statFile(file + '.br')
    if (st) return { enc: 'br', file: file + '.br', st }
  }
  if (/\bgzip\b/.test(accept)) {
    const st = statFile(file + '.gz')
    if (st) return { enc: 'gzip', file: file + '.gz', st }
  }
  return null
}

function sendFile(req, res, found, status = 200) {
  const { file, st, rel } = found
  const ext = extname(file).toLowerCase()
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`
  const headers = {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Cache-Control': status === 200 ? cacheControl(rel) : 'no-cache',
    'ETag': etag,
    'Vary': 'Accept-Encoding',
    'X-Content-Type-Options': 'nosniff',
  }
  if (status === 200 && req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers)
    return res.end()
  }
  const encoded = pickEncoding(req, file)
  const body = encoded || { file, st }
  if (encoded) headers['Content-Encoding'] = encoded.enc
  headers['Content-Length'] = body.st.size
  res.writeHead(status, headers)
  if (req.method === 'HEAD') return res.end()
  createReadStream(body.file).pipe(res)
}

function notFound(req, res) {
  const page = resolveFile('/404.html')
  if (page) return sendFile(req, res, page, 404)
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('Not found')
}

const compress = compression()

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  if (req.method === 'GET' || req.method === 'HEAD') {
    const found = resolveFile(pathname)
    if (found) return sendFile(req, res, found)
  }
  compress(req, res, () => astro(req, res, () => notFound(req, res)))
}).listen(PORT, HOST, () => {
  console.log(`juanma.cc listening on http://${HOST}:${PORT}`)
})
