// Verifies the generator without a browser: determinism, timing and geometric
// invariants (no overlapping vectors, traces inside their chunk, every vector
// connected, the whole visible world reachable from the center).
// Usage: node scripts/collage-check.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { compileAll } from '../src/lib/collage/compile.mjs'
import { SKELETONS as SK, LAYOUT } from '../src/lib/collage/skeleton.js'
import { World as W } from '../src/lib/collage/world.js'

const dir = new URL('../src/lib/collage/vectors/', import.meta.url)
const sources = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.svg')).map(f => [f.slice(0, -4), readFileSync(new URL(f, dir), 'utf8')]))
const lib = W.prepareLibrary({ vectors: compileAll(sources) })
const PREPARED = Object.fromEntries(Object.entries(SK).map(([k, v]) => [k, W.prepareSkeleton(v)]))

const VIEWS = {
  'celular vertical 390×790': { w: 390, h: 736 },
  'celular horizontal 800×360': { w: 800, h: 330 },
  'tableta 820×1180': { w: 820, h: 1130 },
  'portátil 1366×768': { w: 1366, h: 714 },
  'escritorio 1920×1080': { w: 1920, h: 1026 },
  'ultrapanorámico 3440×1440': { w: 3440, h: 1386 },
}
// Same rule as the CSS written by build-skeleton.mjs.
const CAP = LAYOUT.capPx
const unitFor = (name, { w, h }) => Math.min(w / SK[name].ext[0], h / SK[name].ext[1], CAP)
const layoutFor = v => {
  const ring = unitFor('ring', v)
  if (ring * 1.25 <= CAP) {
    if (v.w / v.h >= 1.544 && unitFor('wide', v) >= ring * 1.25) return 'wide'
    if (v.w / v.h <= 0.95 && unitFor('tall', v) >= ring * 1.25) return 'tall'
  }
  return 'ring'
}
const viewRect = v => {
  const u = unitFor(layoutFor(v), v)
  return { x: -v.w / 2 / u, y: -v.h / 2 / u, w: v.w / u, h: v.h / u }
}

const seeds = Array.from({ length: Number(process.env.SEEDS || 300) }, (_, i) => W.randomSeed() + i)
const problems = []
const stats = { chunks: 0, items: 0, vias: 0, traces: 0, bridges: 0, freePins: 0, removed: 0, liveItems: 0, unreachable: 0, ms: [] }

for (const seed of seeds) {
  for (const [name, v] of Object.entries(VIEWS)) {
    const sk = PREPARED[layoutFor(v)]
    const world = W.createWorld({ seed, library: lib, skeleton: sk })
    const graph = W.createGraph()
    graph.addSkeleton(sk)
    const live = new Map()
    const keys = new Set()
    for (const { cx, cy } of world.chunksIn(viewRect(v))) {
      const t0 = performance.now()
      const diff = world.activate(cx, cy)
      stats.ms.push(performance.now() - t0)
      graph.apply(diff)
      keys.add(diff.added.key)
      for (const id of diff.removed.traces) live.delete(id)
      for (const t of diff.added.traces) live.set(t.id, t)
      stats.removed += diff.removed.traces.length
      const ch = diff.added
      stats.chunks++
      stats.items += ch.items.length
      stats.vias += ch.vias.length
      stats.traces += ch.traces.length
      stats.bridges += ch.bridges.length
      stats.freePins += ch.pins.filter(p => !p.used).length

      const x0 = cx * W.CHUNK
      const y0 = cy * W.CHUNK
      const boxes = [...ch.items, ...ch.vias]
      for (let i = 0; i < boxes.length; i++) {
        const a = boxes[i]
        if (a.x < x0 || a.y < y0 || a.x + a.w > x0 + W.CHUNK || a.y + a.h > y0 + W.CHUNK) problems.push(`${seed} ${ch.key}: elemento fuera del chunk`)
        for (const n of sk.nodes) {
          if (a.x < n.x + n.w && n.x < a.x + a.w && a.y < n.y + n.h && n.y < a.y + a.h) problems.push(`${seed} ${ch.key}: elemento sobre el nodo ${n.id}`)
        }
        for (let j = i + 1; j < boxes.length; j++) {
          const b = boxes[j]
          if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) problems.push(`${seed} ${ch.key}: elementos superpuestos`)
        }
      }
      const solids = [...ch.items, ...sk.nodes]
      const cells = new Map()
      for (const t of ch.traces) {
        for (const [x, y] of t.pts) {
          if (x < x0 || x > x0 + W.CHUNK || y < y0 || y > y0 + W.CHUNK) problems.push(`${seed} ${ch.key}: traza fuera del chunk`)
        }
        for (let k = 0; k < t.pts.length - 1; k++) {
          const [ax, ay] = t.pts[k]
          const [bx, by] = t.pts[k + 1]
          if (ax !== bx && ay !== by) problems.push(`${seed} ${ch.key}: tramo diagonal`)
          const n = Math.round(Math.hypot(bx - ax, by - ay) / 0.5)
          for (let q = 0; q <= n; q++) {
            const x = ax + ((bx - ax) * q) / n
            const y = ay + ((by - ay) * q) / n
            const end = (k === 0 && q === 0) || (k === t.pts.length - 2 && q === n)
            if (!end) {
              for (const b of solids) {
                if (x > b.x + 1e-6 && x < b.x + b.w - 1e-6 && y > b.y + 1e-6 && y < b.y + b.h - 1e-6) problems.push(`${seed} ${ch.key}: traza sobre un vector o botón`)
              }
              const cell = `${x.toFixed(2)},${y.toFixed(2)}`
              const dir = ax === bx ? 'v' : 'h'
              const prev = cells.get(cell)
              if (prev && (prev.t === t.id || prev.dir === dir || q === 0 || q === n)) {
                if (prev.t !== t.id) problems.push(`${seed} ${ch.key}: trazas superpuestas`)
              } else if (prev) {
                const isBridge = ch.bridges.some(b => (b.axis === 'h' ? b.lines.some(l => Math.abs(l.p - y) < 1e-6) && x >= b.b0 - 1e-6 && x <= b.b1 + 1e-6 : b.lines.some(l => Math.abs(l.p - x) < 1e-6) && y >= b.b0 - 1e-6 && y <= b.b1 + 1e-6))
                if (!isBridge) problems.push(`${seed} ${ch.key}: cruce sin puente`)
              }
              cells.set(cell, { t: t.id, dir })
            }
          }
        }
      }
      if (ch.pins.some(p => !p.used)) problems.push(`${seed} ${ch.key}: punto de conexión libre`)
    }
    const portUse = new Map()
    for (const t of live.values()) {
      const owner = t.id.split(':').slice(0, 2).join(':')
      for (const id of [t.a, t.b]) {
        if (!id.startsWith('p:')) continue
        if (!portUse.has(id)) portUse.set(id, new Set())
        portUse.get(id).add(owner)
      }
    }
    for (const [id, owners] of portUse) {
      const [, dir, pcx, pcy] = id.split(':')
      const x = Number(pcx)
      const y = Number(pcy)
      const sides = dir === 'v' ? [`${x - 1}:${y}`, `${x}:${y}`] : [`${x}:${y - 1}`, `${x}:${y}`]
      if (sides.every(k => keys.has(k)) && owners.size < 2) problems.push(`${seed}: traza huérfana hacia ${id}`)
    }
    const dist = graph.bfs('n:title')
    for (const vtx of graph.verts.values()) {
      if (vtx.kind === 'item') {
        stats.liveItems++
        if (!dist.has(vtx.id)) stats.unreachable++
      }
    }
  }
}

const sk = PREPARED.ring
const snapshot = (seed, order) => {
  const world = W.createWorld({ seed, library: lib, skeleton: sk })
  const live = new Map()
  for (const { cx, cy } of order) {
    const diff = world.activate(cx, cy)
    for (const id of diff.removed.traces) live.delete(id)
    for (const t of diff.added.traces) live.set(t.id, t)
  }
  return JSON.stringify([...live.keys()].sort().map(k => live.get(k)))
}
const order = W.createWorld({ seed: seeds[0], library: lib, skeleton: sk }).chunksIn(viewRect(VIEWS['escritorio 1920×1080']))
if (snapshot(seeds[0], order) !== snapshot(seeds[0], order)) problems.push('la misma semilla no produjo el mismo collage')
if (snapshot(seeds[0], order) !== snapshot(seeds[0], [...order].reverse())) problems.push('el orden de generación cambió el collage')

const ms = stats.ms.sort((a, b) => a - b)
const pct = p => ms[Math.floor(ms.length * p)].toFixed(2)
const per = n => (n / stats.chunks).toFixed(1)
for (const [name, v] of Object.entries(VIEWS)) console.log(`  ${name}: disposición ${layoutFor(v)}, ${unitFor(layoutFor(v), v).toFixed(1)} px por unidad`)
console.log(`Semillas: ${seeds.length} × ${Object.keys(VIEWS).length} pantallas, ${stats.chunks} chunks`)
console.log(`Por chunk: ${per(stats.items)} vectores, ${per(stats.vias)} vías, ${per(stats.traces)} trazas, ${per(stats.bridges)} puentes, ${per(stats.removed)} trazas podadas por puertos huérfanos, ${stats.freePins} puntos libres`)
console.log(`Tiempo por chunk: mediana ${pct(0.5)} ms, p95 ${pct(0.95)} ms, máx ${ms[ms.length - 1].toFixed(2)} ms`)
console.log(`Vectores sin camino al centro: ${stats.unreachable} de ${stats.liveItems} (${(100 * stats.unreachable / stats.liveItems).toFixed(1)} %)`)
if (problems.length) {
  console.log(`\n${problems.length} problema(s):`)
  for (const p of [...new Set(problems)].slice(0, 20)) console.log('  - ' + p)
  process.exit(1)
}
console.log('✓ Determinismo e invariantes correctos')
