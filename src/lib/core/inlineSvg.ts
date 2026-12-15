import { readFileSync } from 'node:fs'

// Build-time only: turns a small SVG from /public into a data URI so the page
// needs no extra request for it. `path` is the public URL (e.g. /img/github.svg).
const cache = new Map<string, string>()

export function inlineSvg(path: string): string {
  let uri = cache.get(path)
  if (!uri) {
    const svg = readFileSync(`public${path}`, 'utf8').replace(/\s+/g, ' ').trim()
    uri = `data:image/svg+xml,${encodeURIComponent(svg)}`
    cache.set(path, uri)
  }
  return uri
}
