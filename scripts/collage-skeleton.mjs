// Generates the fixed skeleton of the home page from the list of sections:
// node boxes sized by their label and importance, organic but stable
// positions around the centered chip, and a tree of connections that prefers
// related sections and reaches the chip by transitivity. Positions depend only
// on this file (never on the collage seed), so a returning visitor finds every
// option where it was. Writes src/lib/collage/skeleton.js (data for the
// generator), skeleton.css (box positions) and spine.svg (fixed traces).
// Adding a section: add it to SECTIONS and its link to
// src/components/home/Collage.astro, then run: node scripts/collage-skeleton.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'collage')

// angle: preferred direction from the chip in degrees (0 right, 90 down); it
// picks the slot of each layout. tier: L (main), M, S (small). related: ids
// whose connection is preferred. corner: placed at the nearest free spot of
// that corner of the arrangement (on a phone, the corner of the screen).
const SECTIONS = [
  { id: 'projects', label: ['Proyectos', 'Projects'], tier: 'L', angle: -58, related: ['tools', 'games', 'scripts'] },
  { id: 'tools', label: ['Herramientas', 'Tools'], tier: 'M', angle: 8, related: ['projects', 'scripts'] },
  { id: 'games', label: ['Juegos', 'Games'], tier: 'M', angle: 72, related: ['projects'] },
  { id: 'scripts', label: ['Scripts', 'Scripts'], tier: 'M', angle: 128, related: ['projects', 'tools'] },
  { id: 'contact', label: ['Contacto', 'Contact'], tier: 'M', angle: 190, related: ['about'] },
  { id: 'about', label: ['Sobre mí', 'About me'], tier: 'M', angle: 238, related: ['contact'] },
  { id: 'a11y', label: ['Accesibilidad', 'Accessibility'], tier: 'S', corner: 'bottom-right', related: [] },
]
const TIERS = { L: 2, M: 1.75, S: 1.4 }
const CHIP = { id: 'title', x: -12, y: -5, w: 24, h: 10 }

// Slots: box centers around the chip, irregular on purpose but balanced (the
// chip is always the center of the screen, so a lopsided arrangement would
// shrink everything). The first N are used for N sections, so add slots at
// the end for future sections. Overlaps left by bigger boxes are relaxed.
const LAYOUTS = {
  ring: { slots: [[-19, -15], [9, -19], [32, -6], [24, 11], [-5, 19], [-31, 6], [-36, -24], [38, -22], [-32, 22]] },
  wide: { slots: [[-17, -12], [12, -13], [36, -2], [18, 12], [-4, 13], [-33, 3], [-42, -12], [43, -14], [-30, 15]] },
  tall: { slots: [[-11, -15], [11, -25], [13, -12], [11, 14], [-8, 25], [-12, 12], [-10, -30], [12, 30], [-14, 36]] },
}
const GAP = 3
const MARGIN = 3
const GAIN = 1.15
const CAP_PX = 8
const ROOT_PX = 16

const hash = s => {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

const charEm = c => (/[iljtfrí.' ]/.test(c) ? 0.32 : /[mwMW]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.72 : 0.62)
const labelEm = s => [...s].reduce((n, c) => n + charEm(c), 0)
const ICON = 1.3
const ICON_GAP = 0.5
const PAD = 1

function sizeOf(sec) {
  const f = TIERS[sec.tier]
  const text = Math.max(...sec.label.map(labelEm))
  return { f, w: Math.ceil(f * (text + ICON + ICON_GAP + 2 * PAD)) + 1, h: Math.round(f * 4.4) }
}

const center = b => [b.x + b.w / 2, b.y + b.h / 2]
const overlapGap = (a, b, gap) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

const angleOf = ([x, y]) => (Math.atan2(y, x) * 180) / Math.PI
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180)

// Optimal assignment of sections to slots by direction (all permutations:
// fine for the handful of sections a home page has).
function assign(secs, slots) {
  let best = null
  const used = new Array(slots.length).fill(false)
  const pick = []
  const rec = (i, cost) => {
    if (best && cost >= best.cost) return
    if (i === secs.length) { best = { cost, pick: pick.slice() }; return }
    for (let k = 0; k < slots.length; k++) {
      if (used[k]) continue
      used[k] = true
      pick.push(k)
      rec(i + 1, cost + angDiff(secs[i].angle, angleOf(slots[k])) ** 2)
      pick.pop()
      used[k] = false
    }
  }
  rec(0, 0)
  return best.pick
}

function place(name) {
  const slots = LAYOUTS[name].slots
  const secs = SECTIONS.filter(sec => !sec.corner)
  if (secs.length > slots.length) throw new Error(`${name}: add slots, there are ${secs.length} sections`)
  const pick = assign(secs, slots.slice(0, secs.length))
  const boxes = secs.map((sec, i) => {
    const { f, w, h } = sizeOf(sec)
    const [cx, cy] = slots[pick[i]]
    const jx = Math.round((hash(sec.id + name + 'x') - 0.5) * 2)
    const jy = Math.round((hash(sec.id + name + 'y') - 0.5) * 2)
    return { id: sec.id, f, w, h, x: Math.round(cx - w / 2) + jx, y: Math.round(cy - h / 2) + jy }
  })
  for (let it = 0; it < 400; it++) {
    let moved = false
    for (const b of boxes) {
      for (const o of [CHIP, ...boxes]) {
        if (o === b || !overlapGap(b, o, GAP)) continue
        const [bx, by] = center(b)
        const [ox, oy] = center(o)
        const px = Math.min(b.x + b.w + GAP - o.x, o.x + o.w + GAP - b.x)
        const py = Math.min(b.y + b.h + GAP - o.y, o.y + o.h + GAP - b.y)
        if (px < py) b.x += bx >= ox ? 1 : -1
        else b.y += by >= oy ? 1 : -1
        moved = true
      }
    }
    if (!moved) break
  }
  for (const sec of SECTIONS.filter(s => s.corner)) {
    const { f, w, h } = sizeOf(sec)
    const [vy, vx] = sec.corner.split('-')
    const all = [CHIP, ...boxes]
    const R = Math.max(...all.map(b => Math.max(Math.abs(b.x), Math.abs(b.x + b.w))))
    const B = Math.max(...all.map(b => Math.max(Math.abs(b.y), Math.abs(b.y + b.h))))
    const sx = vx === 'right' ? 1 : -1
    const sy = vy === 'bottom' ? 1 : -1
    let spot = null
    for (let cost = 0; cost < 40 && !spot; cost++) {
      for (let out = 0; out <= cost && !spot; out++) {
        const inward = cost - out
        const x = sx > 0 ? R - w - inward : -R + inward
        for (const y of [sy > 0 ? B - h + out : -B - out]) {
          const box = { id: sec.id, f, w, h, x, y }
          if (!all.some(o => overlapGap(box, o, GAP))) spot = box
        }
        if (!spot && out > 0) {
          const x2 = sx > 0 ? R - w + out : -R - out
          const y2 = sy > 0 ? B - h - inward : -B + inward
          const box = { id: sec.id, f, w, h, x: x2, y: y2 }
          if (!all.some(o => overlapGap(box, o, GAP))) spot = box
        }
      }
    }
    if (!spot) throw new Error(`${name}: no room for ${sec.id}`)
    boxes.push(spot)
  }
  for (const b of boxes) for (const o of [CHIP, ...boxes]) {
    if (o !== b && overlapGap(b, o, GAP - 1)) throw new Error(`${name}: ${b.id} overlaps ${o.id}`)
  }
  return boxes
}

// Octilinear route between two boxes: a 1-unit stub out of each side, joined
// by one straight and one diagonal stretch, avoiding the other boxes.
function routes(a, b) {
  const [acx, acy] = center(a)
  const [bcx, bcy] = center(b)
  const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w))
  const gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h))
  const out = []
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  const sides = gx >= gy ? ['x'] : ['y']
  if (gx > 0 && gy > 0) sides.push(sides[0] === 'x' ? 'y' : 'x')
  for (const axis of sides) {
    let pa, pb, na, nb
    if (axis === 'x') {
      const right = bcx > acx
      const ya = clamp(Math.round(bcy), a.y + 2, a.y + a.h - 2)
      const yb = clamp(Math.round(acy), b.y + 2, b.y + b.h - 2)
      pa = [right ? a.x + a.w : a.x, ya]
      pb = [right ? b.x : b.x + b.w, yb]
      na = [right ? 1 : -1, 0]
      nb = [-na[0], 0]
    } else {
      const down = bcy > acy
      const xa = clamp(Math.round(bcx), a.x + 2, a.x + a.w - 2)
      const xb = clamp(Math.round(acx), b.x + 2, b.x + b.w - 2)
      pa = [xa, down ? a.y + a.h : a.y]
      pb = [xb, down ? b.y : b.y + b.h]
      na = [0, down ? 1 : -1]
      nb = [0, -na[1]]
    }
    const sa = [pa[0] + na[0], pa[1] + na[1]]
    const sb = [pb[0] + nb[0], pb[1] + nb[1]]
    const dx = sb[0] - sa[0]
    const dy = sb[1] - sa[1]
    const d = Math.min(Math.abs(dx), Math.abs(dy))
    const diag = [Math.sign(dx) * d, Math.sign(dy) * d]
    const mid1 = [sa[0] + diag[0], sa[1] + diag[1]]
    const mid2 = [sb[0] - diag[0], sb[1] - diag[1]]
    for (const m of [mid1, mid2]) {
      const pts = [pa, sa, m, sb, pb].filter((p, i, arr) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1])
      out.push(pts)
    }
  }
  return out
}

const segHitsBox = (p, q, b, pad) => {
  const x0 = b.x - pad, y0 = b.y - pad, x1 = b.x + b.w + pad, y1 = b.y + b.h + pad
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const x = p[0] + (q[0] - p[0]) * t
    const y = p[1] + (q[1] - p[1]) * t
    if (x > x0 && x < x1 && y > y0 && y < y1) return true
  }
  return false
}
const cross = (p1, p2, p3, p4) => {
  const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4)
  return d1 * d2 < 0 && d3 * d4 < 0
}
const length = pts => pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0)
const turns = pts => {
  for (let i = 1; i < pts.length - 1; i++) {
    const a = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]
    const b = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]
    if (a[0] * b[0] + a[1] * b[1] < 0) return true
  }
  return false
}

function spineFor(boxes) {
  const all = [CHIP, ...boxes]
  const byId = Object.fromEntries(all.map(b => [b.id, b]))
  const rel = (a, b) => SECTIONS.some(s => (s.id === a && s.related.includes(b)) || (s.id === b && s.related.includes(a)))
  const inTree = new Set(['title'])
  const spine = []
  const leaves = new Set(SECTIONS.filter(s => s.tier === 'S').map(s => s.id))
  while (inTree.size < all.length) {
    let best = null
    for (const u of inTree) {
      if (leaves.has(u)) continue
      for (const v of all) {
        if (inTree.has(v.id)) continue
        for (const pts of routes(byId[u], v)) {
          if (turns(pts)) continue
          const segs = pts.slice(1).map((p, i) => [pts[i], p])
          const blocked = segs.some(([p, q]) => all.some(o => o.id !== u && o.id !== v.id && segHitsBox(p, q, o, 1)))
            || segs.slice(1, -1).some(([p, q]) => [byId[u], v].some(o => segHitsBox(p, q, o, 0.5)))
            || segs.some(([p, q]) => spine.some(s => s.pts.slice(1).some((r, i) => cross(p, q, s.pts[i], r))))
          if (blocked) continue
          const cost = length(pts) * (rel(u, v.id) ? 0.55 : 1) * (u === 'title' ? 1.15 : 1)
          if (!best || cost < best.cost) best = { cost, a: u, b: v.id, pts }
        }
      }
    }
    if (!best) throw new Error('no route left for: ' + all.filter(b => !inTree.has(b.id)).map(b => b.id).join(', '))
    spine.push({ a: best.a, b: best.b, pts: best.pts })
    inTree.add(best.b)
  }
  return spine
}

// Pins for the collage traces: every 3 units along each edge, away from the
// corners and from where the spine leaves the box.
function anchorsFor(b, spine) {
  const ends = spine.flatMap(s => [s.pts[0], s.pts.at(-1)])
  const out = []
  const push = (x, y) => {
    if (ends.some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 2.5)) return
    out.push([x, y])
  }
  for (let x = b.x + 2; x <= b.x + b.w - 2; x += 3) { push(x, b.y); push(x, b.y + b.h) }
  for (let y = b.y + 2; y <= b.y + b.h - 2; y += 3) { push(b.x, y); push(b.x + b.w, y) }
  return out
}

function build(name) {
  const boxes = place(name)
  const spine = spineFor(boxes)
  const nodes = [CHIP, ...boxes].map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, f: b.f, anchors: anchorsFor(b, spine) }))
  const maxX = Math.max(...nodes.map(n => Math.max(Math.abs(n.x), Math.abs(n.x + n.w))))
  const maxY = Math.max(...nodes.map(n => Math.max(Math.abs(n.y), Math.abs(n.y + n.h))))
  return { ext: [2 * (maxX + MARGIN), 2 * (maxY + MARGIN)], nodes, spine }
}

const layouts = Object.fromEntries(Object.keys(LAYOUTS).map(k => [k, build(k)]))
const { ring, wide, tall } = layouts

writeFileSync(join(OUT, 'skeleton.js'), `// Generated by scripts/collage-skeleton.mjs from its SECTIONS list: do not edit.
// World units, origin at the stage center (y grows downward). One layout per
// stage shape: ring (desktop, tablets), wide (landscape phones), tall
// (portrait phones). ext = area each one needs, margin included.
export const LAYOUT = ${JSON.stringify({ gain: GAIN, capPx: CAP_PX })}
export const SKELETONS = ${JSON.stringify(layouts)}
`)

const r = (n, d = 3) => Number(n.toFixed(d))
const unit = sk => `min(calc(100cqw / ${sk.ext[0]}), calc(100cqh / ${sk.ext[1]}), ${CAP_PX / ROOT_PX}rem)`
const positions = (sk, indent) => sk.nodes
  .filter(n => n.id !== 'title')
  .map(n => `${indent}[data-node="${n.id}"] { --x: ${n.x}; --y: ${n.y}; --w: ${n.w}; --h: ${n.h}; --f: ${n.f}; }`)
  .join('\n')
const show = (name, indent) => ['ring', 'wide', 'tall'].filter(l => l !== name).map(l => `.sp-${l}`).join(', ') + ` { display: none; }\n${indent}.sp-${name} { display: inline; }`
const wideAspect = r((wide.ext[0] * GAIN) / ring.ext[1])
const wideMaxH = r((ring.ext[1] * CAP_PX) / GAIN / ROOT_PX, 2)
const tallAspect = r(ring.ext[0] / (tall.ext[1] * GAIN))
const tallMaxW = r((ring.ext[0] * CAP_PX) / GAIN / ROOT_PX, 2)

const css = `.cg-stage > * { --layout: ring; --u: ${unit(ring)}; }
${positions(ring, '')}
${show('ring', '')}
@container stage (min-aspect-ratio: ${wideAspect}) and (max-height: ${wideMaxH}rem) {
  .cg-stage > * { --layout: wide; --u: ${unit(wide)}; }
${positions(wide, '  ')}
  ${show('wide', '  ')}
}
@container stage (max-aspect-ratio: ${tallAspect}) and (max-width: ${tallMaxW}rem) {
  .cg-stage > * { --layout: tall; --u: ${unit(tall)}; }
${positions(tall, '  ')}
  ${show('tall', '  ')}
}`

// Two short ticks flank every entry into the chip, like the legs of a socket.
const TICK_GAP = 0.5
const TICK_LEN = 0.6
const chipTicks = ([x, y], [nx, ny]) => {
  const ox = Math.sign(nx - x)
  const oy = Math.sign(ny - y)
  return [-1, 1].map(k => `M${r(x + k * TICK_GAP * Math.abs(oy))} ${r(y + k * TICK_GAP * Math.abs(ox))}l${r(ox * TICK_LEN)} ${r(oy * TICK_LEN)}`).join('')
}

const half = Math.ceil(Math.max(...Object.values(layouts).flatMap(l => l.ext)) / 2)
const group = (name, sk) => {
  const d = sk.spine.map(s => 'M' + s.pts.map(p => p.join(' ')).join('L')).join('')
  const pads = sk.spine.flatMap(s => [s.a === 'title' ? null : s.pts[0], s.pts.at(-1)]).filter(Boolean)
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".5"/>`).join('')
  const ticks = sk.spine.filter(s => s.a === 'title').map(s => chipTicks(s.pts[0], s.pts[1])).join('')
  return `      <g class="sp-${name}"><path d="${d}"/><path class="sp-ticks" d="${ticks}"/><g class="sp-pad">${pads}</g></g>`
}
const svg = `    <svg class="cg-spine" viewBox="${-half} ${-half} ${2 * half} ${2 * half}" style="--half:${half}" aria-hidden="true" focusable="false">
      <rect class="sp-chip" x="-12" y="-5" width="24" height="10" rx="1"/>
${group('ring', ring)}
${group('wide', wide)}
${group('tall', tall)}
    </svg>`

const note = '/* Generated by scripts/collage-skeleton.mjs: do not edit. */\n'
writeFileSync(join(OUT, 'skeleton.css'), note + css + '\n')
writeFileSync(join(OUT, 'spine.svg'), svg.replace(/^ {4}/gm, '') + '\n')
for (const [k, l] of Object.entries(layouts)) {
  console.log(`✓ ${k}: área ${l.ext.join('×')} u; conexiones ${l.spine.map(s => `${s.a}→${s.b}`).join(', ')}`)
}
console.log(`  ancho si aspecto ≥ ${wideAspect} y alto ≤ ${wideMaxH}rem; alto si aspecto ≤ ${tallAspect} y ancho ≤ ${tallMaxW}rem; tope ${CAP_PX} px por unidad`)
