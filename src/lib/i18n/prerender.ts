import { parse } from 'parse5'
import { es } from '../../data/i18n/es'

// Rewrites a rendered page into the default language (Spanish) using the same
// data-i18n attributes the client uses, so visitors in Spanish get the final
// text in the HTML and never download a dictionary. Edits are spliced by
// source offset, leaving the rest of the markup byte-for-byte intact.

const ATTRS: Record<string, string> = {
  'data-i18n-placeholder': 'placeholder',
  'data-i18n-title': 'title',
  'data-i18n-aria-label': 'aria-label',
}

interface Edit { start: number; end: number; text: string }

const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

function lookup(dict: any, path: string): unknown {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict)
}

// Page-scoped dictionaries (MainLayout's i18nExtra) travel in the page itself.
function pageDict(html: string): any {
  const m = html.match(/<script type="application\/json" id="i18n-extra">([\s\S]*?)<\/script>/)
  if (!m) return es
  const extra = JSON.parse(m[1])
  return { ...es, pd: { ...es.pd, [extra.ns]: extra.es } }
}

export function renderSpanish(html: string): string {
  const dict = pageDict(html)
  const doc = parse(html, { sourceCodeLocationInfo: true })
  const edits: Edit[] = []

  const visit = (node: any) => {
    const loc = node.sourceCodeLocation
    let replaced = false
    if (node.attrs && loc?.startTag) {
      const attrs = Object.fromEntries(node.attrs.map((a: any) => [a.name, a.value]))
      const key = attrs['data-i18n']
      const val = key ? lookup(dict, key) : undefined
      if (typeof val === 'string' && loc.endTag) {
        const inner = node.tagName !== 'title' && val.includes('<') ? val : escapeText(val)
        edits.push({ start: loc.startTag.endOffset, end: loc.endTag.startOffset, text: inner })
        replaced = true
      }
      for (const [marker, target] of Object.entries(ATTRS)) {
        const k = attrs[marker]
        const v = k ? lookup(dict, k) : undefined
        if (typeof v !== 'string') continue
        const text = `${target}="${escapeAttr(v)}"`
        const at = loc.startTag.attrs?.[target]
        if (at) edits.push({ start: at.startOffset, end: at.endOffset, text })
        else {
          const tagEnd = loc.startTag.endOffset
          const insertAt = html[tagEnd - 2] === '/' ? tagEnd - 2 : tagEnd - 1
          edits.push({ start: insertAt, end: insertAt, text: ` ${text}` })
        }
      }
    }
    if (replaced) return
    const children = node.content?.childNodes ?? node.childNodes
    if (children) children.forEach(visit)
  }
  visit(doc)

  edits.sort((a, b) => b.start - a.start || b.end - a.end)
  let out = html
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end)
  return out
}
