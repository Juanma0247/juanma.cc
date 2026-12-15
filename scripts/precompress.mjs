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
