// Writes .br and .gz siblings for every compressible file in dist/client, at
// maximum compression, so server.mjs can serve them without compressing on
// each request.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'

const ROOT = fileURLToPath(new URL('../dist/client/', import.meta.url))
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.svg', '.py', '.r', '.vcf', '.ttf', '.otf', '.ico', '.webmanifest'])
const MIN_BYTES = 512

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* walk(path)
    else yield path
  }
}

let files = 0
let before = 0
let after = 0
for (const path of walk(ROOT)) {
  if (!COMPRESSIBLE.has(extname(path).toLowerCase())) continue
  const data = readFileSync(path)
  if (data.length < MIN_BYTES) continue
  const br = brotliCompressSync(data, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  })
  const gz = gzipSync(data, { level: 9 })
  if (br.length < data.length) writeFileSync(path + '.br', br)
  if (gz.length < data.length) writeFileSync(path + '.gz', gz)
  files++
  before += data.length
  after += Math.min(br.length, data.length)
}
console.log(`precompress: ${files} files, ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB (brotli)`)

// ── Performance budget ──────────────────────────────────────────────────────
// First-visit bytes (Brotli) before the page is usable: the HTML plus the CSS,
// preloaded fonts and JS it loads up front, following static imports between
// build chunks. Images are not counted (they load progressively).
const BUDGET_KB = 100
const MAIN_PAGES = { '/': 'index.html', '/projects': 'projects/index.html', '/scripts': 'scripts/index.html', '/contact': 'contact/index.html' }

const brSize = file => {
  try { return statSync(file + '.br').size } catch { return statSync(file).size }
}

function initialFiles(html) {
  const seen = new Set()
  const queue = [...html.matchAll(/(?:href|src)="(\/_astro\/[^"]+\.(?:css|js|woff2))"/g)].map(m => m[1])
  while (queue.length) {
    const url = queue.shift()
    if (seen.has(url)) continue
    seen.add(url)
    if (!url.endsWith('.js')) continue
    const code = readFileSync(join(ROOT, url), 'utf8')
    for (const m of code.matchAll(/(?:^|[;\s])import\s*(?:[\w{},*\s]+from\s*)?["']\.\/([^"']+\.js)["']/g)) queue.push(`/_astro/${m[1]}`)
  }
  return [...seen]
}

let over = false
for (const [route, file] of Object.entries(MAIN_PAGES)) {
  const htmlPath = join(ROOT, file)
  const files = initialFiles(readFileSync(htmlPath, 'utf8'))
  const total = brSize(htmlPath) + files.reduce((n, url) => n + brSize(join(ROOT, url)), 0)
  const kb = total / 1024
  if (kb > BUDGET_KB) over = true
  console.log(`budget ${route.padEnd(10)} ${kb.toFixed(1).padStart(6)} KB / ${BUDGET_KB} KB (${files.length} files)${kb > BUDGET_KB ? '  <-- OVER BUDGET' : ''}`)
}
if (over) console.warn('precompress: some main pages exceed the performance budget (see ANALISIS-OPTIMIZACION-CARGA.md)')
