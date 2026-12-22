// Vector animations. Each vector may define a track (the path a pulse follows
// inside it) and three reactions: receive (a pulse enters), stop (it passes a
// track node) and emit (it leaves). A vector serving as a step plays all three.
//
// Cost model: vectors are <use> instances of a shared sprite and stay that way.
// Only while a vector reacts is its <use> swapped for an inline copy, animated
// with the Web Animations API (no per-frame JavaScript), and swapped back when
// the last animation ends. The number of live copies is capped.
const SVGNS = 'http://www.w3.org/2000/svg'
const defs = {}
const graphs = new Map()
const routes = new Map()
const key = (x, y) => `${Math.round(x * 100)},${Math.round(y * 100)}`
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

function define(id, def) {
  defs[id] = def
  graphs.delete(id)
}

// Track entries are polylines ([[x, y], ...]) or { pts, cost, oneway } to
// make a branch cheaper or dearer for the router, or walkable only in the
// order of its points. Nodes are merged by position.
function graphOf(vec, def) {
  let g = graphs.get(vec.id)
  if (g) return g
  const nodes = []
  const index = new Map()
  const node = p => {
    const k = key(p[0], p[1])
    let i = index.get(k)
    if (i === undefined) {
      i = nodes.length
      index.set(k, i)
      nodes.push({ p: [p[0], p[1]], adj: [] })
    }
    return i
  }
  for (const entry of def.track || []) {
    const pts = Array.isArray(entry) ? entry : entry.pts
    const cost = Array.isArray(entry) ? 1 : entry.cost || 1
    const oneway = !Array.isArray(entry) && entry.oneway
    for (let i = 1; i < pts.length; i++) {
      const a = node(pts[i - 1])
      const b = node(pts[i])
      if (a === b) continue
      const len = dist(pts[i - 1], pts[i])
      nodes[a].adj.push({ to: b, len, w: len * cost })
      if (!oneway) nodes[b].adj.push({ to: a, len, w: len * cost })
    }
  }
  const joins = vec.anchors.map(a => {
    let best = 0
    let bd = Infinity
    nodes.forEach((n, i) => {
      const d = dist(a, n.p)
      if (d < bd) { bd = d; best = i }
    })
    return best
  })
  g = { nodes, joins }
  graphs.set(vec.id, g)
  return g
}

function shortest(g, from, to, jitter) {
  if (from === to) return [from]
  const n = g.nodes.length
  const best = new Float64Array(n).fill(Infinity)
  const prev = new Int32Array(n).fill(-1)
  const done = new Uint8Array(n)
  best[from] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && best[i] < Infinity && (u < 0 || best[i] < best[u])) u = i
    if (u < 0 || u === to) break
    done[u] = 1
    for (const e of g.nodes[u].adj) {
      const w = best[u] + e.w * (jitter ? 0.75 + Math.random() * 0.5 : 1)
      if (w < best[e.to]) { best[e.to] = w; prev[e.to] = u }
    }
  }
  if (prev[to] < 0) return [from]
  const path = [to]
  while (path[0] !== from) path.unshift(prev[path[0]])
  return path
}

// The route of one pass in vector units: from the entry pin to the exit pin
// through the track. entry is null when the vector emits a new pulse, exit is
// null when the pulse dies inside it.
function route(vec, entry, exit) {
  const def = defs[vec.id]
  if (!def || !def.track) return null
  const id = `${vec.id}|${entry}|${exit}`
  if (!def.jitter && routes.has(id)) return routes.get(id)
  const g = graphOf(vec, def)
  const a = entry == null ? null : vec.anchors[entry]
  const b = exit == null ? null : vec.anchors[exit]
  const ja = entry == null ? null : g.joins[entry]
  const jb = exit == null ? null : g.joins[exit]
  // def.via(entry, exit) may name a point the route must go through.
  const via = ja != null && jb != null && def.via ? def.via(entry, exit) : null
  let path
  if (ja == null) path = [jb]
  else if (jb == null) path = [ja]
  else if (via) {
    let jv = 0
    g.nodes.forEach((n, i) => { if (dist(n.p, via) < dist(g.nodes[jv].p, via)) jv = i })
    path = [...shortest(g, ja, jv, def.jitter), ...shortest(g, jv, jb, def.jitter).slice(1)]
  } else path = shortest(g, ja, jb, def.jitter)
  const pts = []
  const push = p => { if (!pts.length || dist(pts[pts.length - 1], p) > 1e-6) pts.push(p) }
  if (a) push(a)
  const at = []
  for (const i of path) {
    push(g.nodes[i].p)
    at.push(pts.length - 1)
  }
  if (b) push(b)
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]))
  const stops = path.map((ni, k) => {
    const i = at[k]
    const p = pts[i]
    const q = pts[Math.min(pts.length - 1, i + 1)]
    const o = pts[Math.max(0, i - 1)]
    let dx = q[0] - o[0]
    let dy = q[1] - o[1]
    const l = Math.hypot(dx, dy) || 1
    return {
      x: p[0],
      y: p[1],
      s: cum[i],
      dir: [dx / l, dy / l],
      entry: k === 0 && entry != null,
      exit: k === path.length - 1 && exit != null,
    }
  })
  const r = { pts, cum, len: cum[cum.length - 1], stops }
  if (!def.jitter) routes.set(id, r)
  return r
}

// Paint of the shapes effects add, named like the vector classes.
const PAINT = {
  line: 'fill:none;stroke:var(--v-line)',
  accent: 'fill:none;stroke:var(--v-accent)',
  soft: 'fill:none;stroke:var(--v-soft)',
  dot: 'fill:var(--v-line);stroke:none',
  solid: 'fill:var(--v-accent);stroke:none',
  area: 'fill:var(--v-fill);stroke:none',
}

function styleHas(el, prop) {
  const s = el.getAttribute('style') || ''
  const m = s.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`))
  return m ? m[1].trim() !== 'none' : prop === 'stroke'
}

// The toolkit the definitions use. Every effect takes t, its delay in ms
// from the moment the pulse enters, and records when it ends.
function createContext(g, accent) {
  let end = 0
  const now = performance.now()
  const run = (el, frames, t, dur, opts = {}) => {
    if (!el) return null
    end = Math.max(end, t + dur)
    return el.animate(frames, { duration: dur, delay: Math.max(0, t), easing: opts.easing || 'ease-out', fill: opts.fill || 'none', composite: opts.composite })
  }
  const boxed = (el, origin = 'center') => {
    el.style.transformBox = 'fill-box'
    el.style.transformOrigin = origin
    return el
  }
  const pivot = (el, cx, cy) => {
    el.style.transformBox = 'view-box'
    el.style.transformOrigin = `${cx}px ${cy}px`
    return el
  }
  const make = (tag, attrs, style) => {
    const el = document.createElementNS(SVGNS, tag)
    for (const k in attrs) el.setAttribute(k, attrs[k])
    if (style) el.setAttribute('style', style)
    g.appendChild(el)
    return el
  }
  const temp = (el, anim) => {
    if (anim) anim.onfinish = anim.oncancel = () => el.remove()
    else el.remove()
    return el
  }
  // Indexes refer to the drawing as authored, before any effect added nodes.
  const base = g.__kids || (g.__kids = [...g.children])
  const kids = () => base

  const fx = {
    g,
    accent,
    get end() { return end },
    el: i => base[i] || null,
    // Elements whose center (circle, ellipse, rect) is within r of x, y.
    near(x, y, r = 0.35) {
      const out = []
      for (const el of kids()) {
        const tag = el.tagName
        let cx
        let cy
        if (tag === 'circle' || tag === 'ellipse') {
          cx = +el.getAttribute('cx')
          cy = +el.getAttribute('cy')
        } else if (tag === 'rect') {
          cx = +el.getAttribute('x') + el.getAttribute('width') / 2
          cy = +el.getAttribute('y') + el.getAttribute('height') / 2
        } else continue
        if (Math.hypot(cx - x, cy - y) <= r && !el.dataset.fxHidden) out.push(el)
      }
      return out
    },
    at(x, y, r) { return fx.near(x, y, r)[0] || null },
    pop(el, t, { k = 1.35, dur = 380, origin } = {}) {
      if (!el) return
      run(boxed(el, origin), [{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: 0.35 }, { transform: 'scale(1)' }], t, dur)
    },
    squash(el, t, { dur = 320 } = {}) {
      if (!el) return
      run(boxed(el), [{ transform: 'scale(1)' }, { transform: 'scale(.55)', offset: 0.4 }, { transform: 'scale(1.12)', offset: 0.75 }, { transform: 'scale(1)' }], t, dur)
    },
    // A dot divides across the direction of travel and closes again behind
    // the pulse. The halves replace the dot for the life of the live copy.
    split(el, t, dir, { gap = 0.55, dur = 420 } = {}) {
      if (!el || el.tagName !== 'circle') return
      let h = el.__halves
      if (!h) {
        const cx = +el.getAttribute('cx')
        const cy = +el.getAttribute('cy')
        const r = +el.getAttribute('r')
        const filled = styleHas(el, 'fill')
        const style = el.getAttribute('style') || ''
        const wrap = document.createElementNS(SVGNS, 'g')
        const deg = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI
        wrap.setAttribute('transform', `rotate(${deg.toFixed(1)} ${cx} ${cy})`)
        const half = sweep => {
          const p = document.createElementNS(SVGNS, 'path')
          p.setAttribute('d', `M${cx - r} ${cy}A${r} ${r} 0 0 ${sweep} ${cx + r} ${cy}${filled ? 'Z' : ''}`)
          p.setAttribute('style', style)
          wrap.appendChild(p)
          return p
        }
        h = el.__halves = [half(1), half(0)]
        el.after(wrap)
        el.style.visibility = 'hidden'
        el.dataset.fxHidden = '1'
        h.r = r
      }
      const d = h.r * gap
      h.forEach((p, i) => {
        const s = i ? -1 : 1
        run(p, [
          { transform: 'translate(0,0)' },
          { transform: `translate(0,${s * d}px)`, offset: 0.3, easing: 'cubic-bezier(.3,0,.2,1)' },
          { transform: 'translate(0,0)' },
        ], t, dur, { easing: 'cubic-bezier(.2,.8,.2,1)' })
      })
    },
    // Swells and vanishes at once, stays gone hold ms, then grows back.
    explode(el, t, { k = 2, spin = 0, hold = 500 } = {}) {
      if (!el) return
      const T = 220 + hold + 320
      const a = 220 / T
      run(boxed(el), [
        { transform: 'scale(1) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.2,.8,.2,1)' },
        { transform: `scale(${k}) rotate(${spin}deg)`, opacity: 0, offset: a },
        { transform: 'scale(0) rotate(0deg)', opacity: 0, offset: a + 0.001 },
        { transform: 'scale(0) rotate(0deg)', opacity: 0, offset: (220 + hold) / T, easing: 'cubic-bezier(.3,1.4,.5,1)' },
        { transform: 'scale(1) rotate(0deg)', opacity: 1 },
      ], t, T, { easing: 'linear' })
    },
    ring(x, y, t, { r = 1, out = true, dur = 520 } = {}) {
      const c = make('circle', { cx: x, cy: y, r }, 'fill:none;stroke:var(--v-accent);stroke-width:1px;vector-effect:non-scaling-stroke;opacity:0')
      boxed(c)
      const frames = out
        ? [{ transform: 'scale(.5)', opacity: 0.9 }, { transform: 'scale(2.2)', opacity: 0 }]
        : [{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(.5)', opacity: 0.9 }]
      temp(c, run(c, frames, t, dur, { easing: out ? 'ease-out' : 'ease-in' }))
    },
    // An accent copy laid over the element fades in and out. Colors are not
    // interpolated: Chrome mixes color-mix() (oklab) and hex values wrongly.
    tint(el, t, { dur = 420 } = {}) {
      if (!el) return
      const c = el.cloneNode(false)
      let style = (el.getAttribute('style') || '').replace(/(^|;)\s*(fill|stroke|transform-box|transform-origin)\s*:[^;]*/g, '')
      if (styleHas(el, 'fill')) style += ';fill:var(--v-accent)'
      if (styleHas(el, 'stroke')) style += ';stroke:var(--v-accent)'
      c.setAttribute('style', style + ';opacity:0')
      el.after(c)
      temp(c, run(c, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], t, dur))
    },
    shift(el, t, dx, dy, { dur = 420, hold = 0 } = {}) {
      if (!el) return
      const m = `translate(${dx}px,${dy}px)`
      const frames = hold
        ? [{ transform: 'none' }, { transform: m, offset: 0.25 }, { transform: m, offset: 0.25 + hold }, { transform: 'none' }]
        : [{ transform: 'none' }, { transform: m, offset: 0.4 }, { transform: 'none' }]
      run(el, frames, t, dur, { easing: 'ease-in-out' })
    },
    spin(el, t, deg, cx, cy, { dur = 700, back = false } = {}) {
      if (!el) return
      const frames = back
        ? [{ transform: 'rotate(0deg)' }, { transform: `rotate(${deg}deg)`, offset: 0.45 }, { transform: 'rotate(0deg)' }]
        : [{ transform: 'rotate(0deg)' }, { transform: `rotate(${deg}deg)` }]
      run(pivot(el, cx, cy), frames, t, dur, { easing: 'cubic-bezier(.4,0,.2,1)' })
    },
    swing(el, t, deg, cx, cy, { dur = 1100 } = {}) {
      if (!el) return
      run(pivot(el, cx, cy), [
        { transform: 'rotate(0deg)' },
        { transform: `rotate(${deg}deg)`, offset: 0.32 },
        { transform: `rotate(${-deg * 0.12}deg)`, offset: 0.7 },
        { transform: 'rotate(0deg)' },
      ], t, dur, { easing: 'ease-in-out' })
    },
    draw(el, t, { dur = 420 } = {}) {
      if (!el) return
      el.setAttribute('pathLength', '1')
      run(el, [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], t, dur, { easing: 'ease-in-out' })
    },
    // The element travels by dx, dy shrinking, merges into what is there and
    // is rebuilt in its place after hold ms. With back, it is the reverse:
    // it vanishes from its place and arrives from dx, dy.
    fly(el, t, dx, dy, { dur = 420, hold = 0, back = false } = {}) {
      if (!el) return
      const to = `translate(${dx}px,${dy}px)`
      boxed(el)
      if (back) {
        run(el, [
          { transform: `${to} scale(.4)`, opacity: 0 },
          { transform: `${to} scale(.8)`, opacity: 1, offset: 0.2 },
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
        ], t, dur, { easing: 'cubic-bezier(.4,0,.2,1)' })
        return
      }
      const T = dur + hold + 260
      const a = dur / T
      run(el, [
        { transform: 'translate(0,0) scale(1)', opacity: 1, easing: 'cubic-bezier(.4,0,.2,1)' },
        { transform: `${to} scale(.8)`, opacity: 1, offset: a * 0.8 },
        { transform: `${to} scale(.4)`, opacity: 0, offset: a },
        { transform: 'translate(0,0) scale(.4)', opacity: 0, offset: Math.min(1, a + 0.001) },
        { transform: 'translate(0,0) scale(.4)', opacity: 0, offset: (dur + hold) / T, easing: 'ease-out' },
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
      ], t, T, { easing: 'linear' })
    },
    // A temporary stroke over the drawing (accent by default): drawn, then faded.
    trace(d, t, { dur = 520, width = 1, cls = 'accent' } = {}) {
      const p = make('path', { d, pathLength: 1 }, `${PAINT[cls]};stroke-width:calc(var(--sw) * ${width});stroke-dasharray:1 1;stroke-dashoffset:1`)
      temp(p, run(p, [
        { strokeDashoffset: 1, opacity: 1 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.45 },
        { strokeDashoffset: 0, opacity: 0 },
      ], t, dur))
    },
    // Low level, for effects of their own: a temporary shape painted like a
    // vector class (inserted before another element to stay under it), an
    // animation that counts towards the end of the pass, and removal of the
    // shape when its animation ends.
    add(tag, attrs, cls = 'line', before = null) {
      const el = document.createElementNS(SVGNS, tag)
      for (const k in attrs) el.setAttribute(k, attrs[k])
      el.setAttribute('style', PAINT[cls] || cls)
      if (before) g.insertBefore(el, before)
      else g.appendChild(el)
      return el
    },
    animate: (el, frames, t, dur, opts) => run(el, frames, t, dur, opts),
    pivot: (el, cx, cy) => pivot(el, cx, cy),
    drop: (el, anim) => temp(el, anim),
    // True while a scene started by an earlier pulse is still playing, so a
    // second pulse does not start it again on top; otherwise books it.
    busy(name, ms) {
      const k = `__busy_${name}`
      if ((g[k] || 0) > now) return true
      g[k] = now + ms
      return false
    },
    // A dot born at from that travels to to and is absorbed there; it
    // arrives (85 % of dur) at time t.
    particle(from, to, t, { dur = 340, r = 0.35, cls = 'dot' } = {}) {
      const p = boxed(fx.add('circle', { cx: from[0], cy: from[1], r }, cls))
      const m = `translate(${to[0] - from[0]}px,${to[1] - from[1]}px)`
      temp(p, run(p, [
        { transform: 'translate(0,0) scale(0)', opacity: 0 },
        { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0.2, easing: 'cubic-bezier(.5,0,.7,1)' },
        { transform: `${m} scale(.85)`, opacity: 1, offset: 0.85 },
        { transform: `${m} scale(0)`, opacity: 0 },
      ], t - dur * 0.85, dur, { easing: 'linear', fill: 'backwards' }))
    },
    // A temporary shape that pops in at t and fades out at until.
    mark(el, t, until, { k = 1.25 } = {}) {
      const T = Math.max(240, until - t + 200)
      boxed(el)
      temp(el, run(el, [
        { transform: 'scale(0)', opacity: 0 },
        { transform: `scale(${k})`, opacity: 1, offset: 90 / T },
        { transform: 'scale(1)', opacity: 1, offset: 160 / T },
        { transform: 'scale(1)', opacity: 1, offset: 1 - 200 / T },
        { transform: 'scale(1)', opacity: 0 },
      ], t, T, { easing: 'ease-out', fill: 'backwards' }))
    },
    // Fades the element out at t and back in after hold ms.
    hide(el, t, hold, { fade = 120 } = {}) {
      if (!el) return
      const T = fade + hold + 220
      run(el, [{ opacity: 1 }, { opacity: 0, offset: fade / T }, { opacity: 0, offset: (fade + hold) / T }, { opacity: 1 }], t, T, { easing: 'linear' })
    },
    // A temporary soft accent area, for cells and faces.
    area(d, t, { dur = 460 } = {}) {
      const p = make('path', { d }, 'fill:var(--v-accent);stroke:none;opacity:0')
      temp(p, run(p, [{ opacity: 0 }, { opacity: 0.35, offset: 0.3 }, { opacity: 0 }], t, dur))
    },
  }
  return fx
}

// Plays one pass on an inline copy g. speed is in vector units per second.
// Returns the time in ms until the last animation ends.
function play(g, vec, r, speed, accent) {
  const def = defs[vec.id]
  if (!def) return 0
  const fx = createContext(g, accent)
  const ms = s => (s / speed) * 1000
  // When the pulse reaches a point of its route, and whether it goes through.
  fx.timeAt = (x, y) => {
    const st = r.stops.find(q => Math.hypot(q.x - x, q.y - y) < 0.05)
    return st ? ms(st.s) : null
  }
  fx.passes = r.stops.some(q => q.entry) && r.stops.some(q => q.exit)
  fx.tOut = ms(r.stops[r.stops.length - 1].s)
  fx.stops = r.stops.map(q => ({ x: q.x, y: q.y, t: ms(q.s), entry: q.entry, exit: q.exit }))
  for (const s of r.stops) {
    const st = { ...s, t: ms(s.s) }
    if (s.entry) (def.receive || receiveDefault)(fx, st, vec)
    if (!s.entry && !s.exit && def.stop) def.stop(fx, st, vec)
    if (s.exit) (def.emit || emitDefault)(fx, st, vec)
  }
  return fx.end
}

function receiveDefault(fx, s) { fx.ring(s.x, s.y, s.t - 200, { out: false, dur: 260 }) }
function emitDefault(fx, s) { fx.ring(s.x, s.y, s.t) }

// Collage side: swaps <use> instances for live copies while they react.
function createManager({ library, scale, itemEl, maxLive = 10 }) {
  const vectors = new Map(library.vectors.map(v => [v.id, v]))
  const live = new Map()
  const supported = typeof Element !== 'undefined' && 'animate' in Element.prototype
  let accent = '#088'
  let timer = 0
  let enabled = true

  function refresh(color) { accent = color || accent }

  function hydrate(vert, vec) {
    let rec = live.get(vert.id)
    if (rec && rec.g.isConnected) return rec
    if (live.size >= maxLive) return null
    const use = itemEl(vert.id)
    if (!use || !use.isConnected) return null
    const g = document.createElementNS(SVGNS, 'g')
    const k = vert.w / vec.w
    g.setAttribute('class', 'cg-item is-live')
    g.setAttribute('data-id', vert.id)
    g.setAttribute('data-v', vec.id)
    g.setAttribute('transform', vert.flip ? `matrix(${-k} 0 0 ${k} ${vert.x + vert.w} ${vert.y})` : `matrix(${k} 0 0 ${k} ${vert.x} ${vert.y})`)
    g.innerHTML = vec.body
    use.replaceWith(g)
    rec = { g, use, until: 0 }
    live.set(vert.id, rec)
    return rec
  }

  function sweep() {
    timer = 0
    const now = performance.now()
    let next = Infinity
    for (const [id, rec] of live) {
      if (rec.until <= now || !rec.g.isConnected) {
        if (rec.g.isConnected) rec.g.replaceWith(rec.use)
        live.delete(id)
      } else next = Math.min(next, rec.until)
    }
    if (next < Infinity) timer = setTimeout(sweep, next - now + 30)
  }

  function toVector(vert, vec, p) {
    const k = vert.w / vec.w
    const x = (p[0] - vert.x) / k
    return [vert.flip ? vec.w - x : x, (p[1] - vert.y) / k]
  }

  function anchorOf(vert, vec, p) {
    if (!p) return null
    const q = toVector(vert, vec, p)
    let best = 0
    let bd = Infinity
    vec.anchors.forEach((a, i) => {
      const d = Math.hypot(a[0] - q[0], a[1] - q[1])
      if (d < bd) { bd = d; best = i }
    })
    return best
  }

  // Called by the lights when a pulse enters a vector (entry), leaves it
  // (exit) or both. speed is in world units per second. Returns the route in
  // world units for the pulse to follow, or null if the vector has no track.
  function pass(vert, entry, exit, speed, animate) {
    const vec = vectors.get(vert.vec)
    if (!vec || !defs[vec.id]) return null
    const r = route(vec, anchorOf(vert, vec, entry), anchorOf(vert, vec, exit))
    if (!r) return null
    const k = vert.w / vec.w
    if (animate && enabled && supported) {
      const rec = hydrate(vert, vec)
      if (rec) {
        // An effect that fails must never stop the lights' frame loop.
        let ms = 0
        try { ms = play(rec.g, vec, r, speed / k, accent) } catch (e) { console.error('fx', vec.id, e) }
        const end = performance.now() + ms + 60
        if (end > rec.until) rec.until = end
        if (!timer) timer = setTimeout(sweep, Math.max(0, rec.until - performance.now()))
      }
    }
    const samples = r.pts.map(([x, y]) => [vert.x + (vert.flip ? vec.w - x : x) * k, vert.y + y * k])
    return { samples, cum: r.cum.map(c => c * k), len: r.len * k, dead: false, inner: true }
  }

  function setEnabled(on) {
    enabled = on
    if (!on) {
      for (const rec of live.values()) rec.until = 0
      sweep()
    }
  }

  function clear() {
    live.clear()
    clearTimeout(timer)
    timer = 0
  }

  return { pass, refresh, setEnabled, clear, has: id => !!defs[id], get live() { return live.size } }
}

export const Fx = { define, defs, route, play, createManager }
