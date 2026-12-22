// Validates and compiles a collage vector (see auxfiles/home-collage/PROPUESTA.md,
// section 6). Pure: no file system, so the Astro build (Collage.astro) and the
// local vector lab share it. A vector that breaks the conventions fails the build.
// Rule: vectors carry no characters (no letters, digits or symbols), so they
// stay secondary decoration and the section labels keep the attention.
const ALLOWED_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'g'])
const TEXT_TAGS = new Set(['text', 'tspan'])
const ALLOWED_CLASSES = new Set(['accent', 'soft', 'fill', 'area', 'solid', 'dot', 'thin', 'dash'])
const DROPPED_ATTRS = /^(id|data-name|stroke-miterlimit|stroke-linecap|stroke-linejoin|font-family|font-weight|xml:space)$/
const FORBIDDEN_ATTRS = /^(opacity|fill-opacity|stroke-opacity|filter|mask|clip-path|href|xlink:href|on\w+)$/
const MIN_SIZE = 4
const MAX_SIZE = 24
const SNAP = 0.6
const THIN_WIDTH = 0.1

// Palette for files exported from Illustrator ("presentation attributes" or
// "inline style"). Each color becomes a class, so the site can retheme it.
const PALETTE = {
  line: ['#000', '#000000', 'black'],
  accent: ['#088', '#008888'],
  soft: ['#999', '#999999'],
  fill: ['#cce7e7'],
  anchor: ['#f0f', '#ff00ff', 'magenta'],
}
const colorRole = c => {
  const v = (c || '').trim().toLowerCase()
  if (!v || v === 'none' || v === 'transparent') return 'none'
  return Object.keys(PALETTE).find(k => PALETTE[k].includes(v)) || null
}

function parseAttrs(src) {
  const attrs = {}
  for (const m of src.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]] = m[2]
  if (attrs.style) {
    for (const decl of attrs.style.split(';')) {
      const [k, ...v] = decl.split(':')
      if (k && v.length) attrs[k.trim()] = v.join(':').trim().replace(/px$/, '')
    }
    delete attrs.style
  }
  return attrs
}

function styleFor(tag, classes) {
  const s = []
  const has = c => classes.includes(c)
  if (has('accent')) s.push('stroke:var(--v-accent)')
  if (has('soft')) s.push('stroke:var(--v-soft)')
  if (has('fill')) s.push('fill:var(--v-fill)')
  if (has('area')) s.push('fill:var(--v-fill)', 'stroke:none')
  if (has('solid')) s.push('fill:var(--v-accent)', 'stroke:none')
  if (has('dot')) s.push('fill:var(--v-line)', 'stroke:none')
  if (has('thin')) s.push('stroke-width:calc(var(--sw) * .6)')
  if (has('dash')) s.push('stroke-dasharray:calc(var(--sw) * 2.5) calc(var(--sw) * 2.5)')
  return s.join(';')
}

// Translates fill/stroke colors into convention classes. Returns null when the
// element is an anchor marker (a magenta dot) that must leave the drawing.
function classesFromColors(tag, a, err) {
  const classes = []
  const fill = colorRole(a.fill)
  const stroke = colorRole(a.stroke)
  if (a.fill !== undefined && fill === null) err(`color de relleno fuera de la paleta en <${tag}>: ${a.fill}`)
  if (a.stroke !== undefined && stroke === null) err(`color de trazo fuera de la paleta en <${tag}>: ${a.stroke}`)
  if (fill === 'anchor' || stroke === 'anchor') return null
  const stroked = stroke && stroke !== 'none'
  if (stroke === 'accent') classes.push('accent')
  if (stroke === 'soft') classes.push('soft')
  if (fill === 'fill') classes.push(stroked ? 'fill' : 'area')
  else if (fill === 'accent') {
    if (stroked) err(`relleno de acento con trazo en <${tag}>: usa el relleno suave #CCE7E7`)
    else classes.push('solid')
  } else if (fill === 'line') {
    if (stroked) err(`relleno negro con trazo en <${tag}>`)
    else classes.push('dot')
  } else if (fill === 'soft') err(`el gris suave solo se usa como trazo (<${tag}>)`)
  if (stroked && a['stroke-width'] !== undefined && Number(a['stroke-width']) <= THIN_WIDTH) classes.push('thin')
  if (stroked && a['stroke-dasharray'] && a['stroke-dasharray'] !== 'none') classes.push('dash')
  return classes
}

function markerCenter(tag, a) {
  if (tag === 'circle' || tag === 'ellipse') return [Number(a.cx || 0), Number(a.cy || 0)]
  if (tag === 'rect') return [Number(a.x || 0) + Number(a.width || 0) / 2, Number(a.y || 0) + Number(a.height || 0) / 2]
  return null
}

export function compile(id, source) {
  const errors = []
  const err = e => errors.push(e)
  const text = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?xml[^>]*>/g, '')
    .replace(/<(title|desc|metadata)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<defs>\s*<\/defs>|<defs\/>/g, '')
  const open = text.match(/<svg\b([^>]*)>/)
  const close = text.lastIndexOf('</svg>')
  if (!open || close < 0) return { id, errors: ['no es un SVG válido'] }
  const attrs = parseAttrs(open[1])

  const vb = (attrs.viewBox || '').trim().split(/[\s,]+/).map(Number)
  const [vx, vy, w, h] = vb
  if (vb.length !== 4 || vx !== 0 || vy !== 0) err('viewBox debe ser "0 0 W H" (mesa de trabajo en el origen)')
  for (const [name, n] of [['ancho', w], ['alto', h]]) {
    if (!Number.isInteger(n) || n % 2 || n < MIN_SIZE || n > MAX_SIZE) {
      err(`${name} ${n}: debe ser par, entre ${MIN_SIZE} y ${MAX_SIZE} unidades (1 unidad = 1 px en Illustrator)`)
    }
  }

  const anchors = (attrs['data-anchors'] || '').trim().split(/\s+/).filter(Boolean).map(a => a.split(',').map(Number))
  let body = text.slice(open.index + open[0].length, close)
  for (const m of body.matchAll(/<\/?([\w:-]+)/g)) {
    if (TEXT_TAGS.has(m[1])) err(`<${m[1]}>: los vectores no llevan caracteres (letras, números ni símbolos); dibuja la idea con formas`)
    else if (!ALLOWED_TAGS.has(m[1])) err(`etiqueta no permitida: <${m[1]}>`)
  }
  body = body.replace(/<(\w+)\b([^>]*?)(\/?)>/g, (all, tag, rest, selfClose) => {
    const a = parseAttrs(rest)
    for (const k of Object.keys(a)) {
      if (DROPPED_ATTRS.test(k) || k.startsWith('xmlns')) delete a[k]
      else if (FORBIDDEN_ATTRS.test(k)) err(`atributo no permitido en <${tag}>: ${k}`)
    }
    let classes = (a.class || '').split(/\s+/).filter(Boolean)
    const painted = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray'].some(k => a[k] !== undefined)
    if (classes.length && painted) err(`<${tag}> mezcla clases y colores: usa solo uno de los dos`)
    if (!classes.length && painted) {
      const derived = classesFromColors(tag, a, err)
      if (derived === null) {
        const c = markerCenter(tag, a)
        if (c) anchors.push(c)
        else err(`el marcador magenta debe ser un círculo o un rectángulo (<${tag}>)`)
        return selfClose ? '' : '<g data-drop>'
      }
      classes = derived
    }
    for (const c of classes) if (!ALLOWED_CLASSES.has(c)) err(`clase desconocida: ${c}`)
    for (const k of ['class', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray']) delete a[k]
    for (const v of Object.values(a)) if (/#[0-9a-f]{3,8}\b|rgba?\(/i.test(v)) err(`color fijo en <${tag}>: ${v}`)
    const style = styleFor(tag, classes)
    const parts = Object.entries(a).map(([k, v]) => `${k}="${v}"`)
    if (style) parts.push(`style="${style}"`)
    return `<${tag}${parts.length ? ' ' + parts.join(' ') : ''}${selfClose ? '/' : ''}>`
  })
  body = body.replace(/<g data-drop><\/\w+>/g, '')
  body = body.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim()

  // Pins sit on whole units so they land on the routing lanes of the collage.
  const snap = (v, max) => (v <= SNAP ? 0 : v >= max - SNAP ? max : Math.round(v))
  const pins = anchors.map(([x, y]) => [snap(x, w), snap(y, h)])
  if (pins.length < 2) err('se necesitan al menos 2 anclajes (data-anchors o puntos magenta)')
  for (const [x, y] of pins) {
    if (![x, y].every(Number.isFinite)) err(`anclaje inválido: ${x},${y}`)
    else if (x < 0 || x > w || y < 0 || y > h) err(`anclaje ${x},${y} fuera de la mesa de trabajo`)
    else if (!(x === 0 || x === w || y === 0 || y === h)) err(`anclaje ${x},${y} no está en un borde ni en una esquina`)
  }

  return {
    id,
    errors,
    source,
    vector: {
      id,
      w,
      h,
      anchors: pins,
      weight: attrs['data-weight'] ? Number(attrs['data-weight']) : 1,
      flip: attrs['data-flip'] === 'x',
      title: { es: attrs['data-title-es'] || id, en: attrs['data-title-en'] || id },
      body,
    },
  }
}

export const symbol = v => `<symbol id="v-${v.id}" viewBox="0 0 ${v.w} ${v.h}" overflow="visible">${v.body}</symbol>`

// Compiles a set of { id: source } and throws with every problem found.
export function compileAll(sources) {
  const results = Object.entries(sources).sort(([a], [b]) => a.localeCompare(b)).map(([id, s]) => compile(id, s))
  const failed = results.filter(r => r.errors.length)
  if (failed.length) {
    throw new Error('Collage vectors with errors:\n' + failed.map(r => `${r.id}.svg\n  - ${r.errors.join('\n  - ')}`).join('\n'))
  }
  return results.map(r => r.vector)
}
