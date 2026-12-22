// The whole module is a self-contained factory so boot.js can also run it
// inside a Web Worker built from its source (works even from file://).
function factory(root) {
  const CHUNK = 48
  const LANE = 0.5
  const GRID = 2
  const MARGIN = 2
  const GAP = 2
  // Vectors are drawn at half the skeleton unit (dense collage) with whole-unit
  // pins, so every pin lands on a routing lane; the site compensates the
  // stroke so they keep the same line weight.
  const VECTOR_SCALE = 0.5
  const NODE_CLEAR = 1
  const SPINE_CLEAR = 0.9
  const PORT_STUB = 3
  const VIA_CLEAR = 1.5
  // Vector slots per square unit: about 13 per chunk before collisions.
  const SLOT_DENSITY = 13 / (48 * 48)
  const PORT_NODE_GAP = 8
  const FILLET = 0.5
  const SEED_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'

  function hash(str) {
    let h = 2166136261 >>> 0
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    h ^= h >>> 16
    h = Math.imul(h, 0x85ebca6b)
    h ^= h >>> 13
    h = Math.imul(h, 0xc2b2ae35)
    h ^= h >>> 16
    return h >>> 0
  }

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  const makeRng = (...parts) => mulberry32(hash(parts.join('|')))

  function randomSeed(length = 6) {
    const bytes = new Uint8Array(length)
    const c = root.crypto
    if (c && c.getRandomValues) c.getRandomValues(bytes)
    else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256)
    let s = ''
    for (const b of bytes) s += SEED_ALPHABET[b % 36]
    return s
  }

  const inflate = (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p })

  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

  const contains = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

  function rectGap(a, b) {
    const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w))
    const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h))
    return Math.hypot(dx, dy)
  }

  function ptSeg(p, a, b) {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy
    let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0
    t = Math.max(0, Math.min(1, t))
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
  }

  function normalOf(x, y, w, h) {
    const nx = x <= 0 ? -1 : x >= w ? 1 : 0
    const ny = y <= 0 ? -1 : y >= h ? 1 : 0
    return [nx, ny]
  }

  function prepareLibrary(lib) {
    const k = VECTOR_SCALE
    return lib.vectors.map(v => ({
      id: v.id,
      w: v.w * k,
      h: v.h * k,
      flip: !!v.flip,
      pins: v.anchors.map(([x, y]) => {
        const [nx, ny] = normalOf(x, y, v.w, v.h)
        return { x: x * k, y: y * k, nx, ny }
      }),
    }))
  }

  function polySegments(pts) {
    const out = []
    for (let i = 0; i < pts.length - 1; i++) out.push([pts[i], pts[i + 1]])
    return out
  }

  function segBox(a, b) {
    return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) }
  }

  function prepareSkeleton(sk) {
    const nodes = sk.nodes.map(n => ({
      id: n.id,
      x: n.x,
      y: n.y,
      w: n.w,
      h: n.h,
      pins: (n.anchors || []).map(([ax, ay]) => {
        const [nx, ny] = normalOf(ax - n.x, ay - n.y, n.w, n.h)
        return { x: ax, y: ay, nx, ny }
      }),
    }))
    const spine = sk.spine.map(s => ({ a: s.a, b: s.b, pts: s.pts }))
    const spineSegs = spine.flatMap(s => polySegments(s.pts))
    const keepOut = [...nodes, ...spineSegs.map(([a, b]) => segBox(a, b))]
    return { nodes, spine, spineSegs, keepOut }
  }

  function edgePorts(seed, key, start, fixed, vertical, sk) {
    const r = makeRng(seed, 'port', key)
    const count = r() < 0.4 ? 3 : 2
    let cands = []
    for (let t = start + 6; t <= start + CHUNK - 6; t += GRID) {
      const x = vertical ? fixed : t
      const y = vertical ? t : fixed
      if (sk.nodes.some(b => contains(inflate(b, PORT_NODE_GAP), x, y))) continue
      const stubs = [-PORT_STUB, 0, PORT_STUB].map(o => (vertical ? [x + o, y] : [x, y + o]))
      if (!stubs.some(([sx, sy]) => sk.keepOut.some(b => contains(inflate(b, 3), sx, sy)))) cands.push(t)
    }
    const picked = []
    for (let k = 0; k < count && cands.length; k++) {
      const t = cands[Math.floor(r() * cands.length)]
      picked.push(t)
      cands = cands.filter(c => Math.abs(c - t) >= 10)
    }
    return picked.sort((a, b) => a - b).map((t, k) => ({
      id: `p:${key}:${k}`,
      x: vertical ? fixed : t,
      y: vertical ? t : fixed,
    }))
  }

  function chunkPorts(seed, cx, cy, sk) {
    const x0 = cx * CHUNK
    const y0 = cy * CHUNK
    const withNormal = (list, nx, ny) => list.map(p => ({ ...p, nx, ny }))
    return [
      ...withNormal(edgePorts(seed, `v:${cx}:${cy}`, y0, x0, true, sk), 1, 0),
      ...withNormal(edgePorts(seed, `v:${cx + 1}:${cy}`, y0, x0 + CHUNK, true, sk), -1, 0),
      ...withNormal(edgePorts(seed, `h:${cx}:${cy}`, x0, y0, false, sk), 0, 1),
      ...withNormal(edgePorts(seed, `h:${cx}:${cy + 1}`, x0, y0 + CHUNK, false, sk), 0, -1),
    ]
  }

  // Chunks form a tree toward the center: each one owns a link port on the
  // edge facing the center, and both chunks sharing it wire it first. Every
  // step moves closer to the center, so the path never leaves the screen.
  function isRootChunk(cx, cy, sk) {
    const area = { x: cx * CHUNK, y: cy * CHUNK, w: CHUNK, h: CHUNK }
    return sk.nodes.some(n => overlaps(n, area))
  }

  function linkPort(seed, cx, cy, sk) {
    if (isRootChunk(cx, cy, sk)) return null
    const mx = cx * CHUNK + CHUNK / 2
    const my = cy * CHUNK + CHUNK / 2
    const horizontal = { key: mx > 0 ? `v:${cx}:${cy}` : `v:${cx + 1}:${cy}`, ok: Math.abs(mx) > CHUNK / 2 }
    const vertical = { key: my > 0 ? `h:${cx}:${cy}` : `h:${cx}:${cy + 1}`, ok: Math.abs(my) > CHUNK / 2 }
    const order = Math.abs(mx) >= Math.abs(my) ? [horizontal, vertical] : [vertical, horizontal]
    for (const { key, ok } of order) {
      if (!ok) continue
      const [dir, ex, ey] = key.split(':')
      const x = Number(ex)
      const y = Number(ey)
      const list = dir === 'v'
        ? edgePorts(seed, key, y * CHUNK, x * CHUNK, true, sk)
        : edgePorts(seed, key, x * CHUNK, y * CHUNK, false, sk)
      if (list.length) return list[Math.floor(list.length / 2)].id
    }
    return null
  }

  function linkPorts(seed, cx, cy, sk) {
    const out = new Set()
    const own = linkPort(seed, cx, cy, sk)
    if (own) out.add(own)
    for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
      const id = linkPort(seed, nx, ny, sk)
      if (id) out.add(id)
    }
    return out
  }

  // Vector slots. Slots sit on a jittered grid; each picks the vector whose
  // nearest copy is farthest away (unused vectors first, ties at random), so
  // every vector is used and copies stay far apart without any regular
  // pattern. The grid is split into blocks of at most one copy of each vector,
  // and blocks are labelled in four phases (a 2×2 colouring) that only look at
  // already labelled neighbours: each block depends on a bounded area, and
  // neighbouring chunks agree without seeing each other. The grid is shifted
  // half a block so the screen centre falls inside one block, where all
  // vectors are different: repeats only appear towards the edges.
  const slotCache = new Map()

  function slotPlan(seed, n) {
    const key = `${seed}|${n}`
    let plan = slotCache.get(key)
    if (!plan) {
      const B = Math.max(1, Math.floor(Math.sqrt(n)))
      const a = 1 / Math.sqrt(SLOT_DENSITY)
      plan = { n, B, a, L: B * a, cap: 2 * B * a, blocks: new Map() }
      slotCache.set(key, plan)
    }
    return plan
  }

  function blockSlots(seed, p, I, J) {
    const key = `${I}:${J}`
    let out = p.blocks.get(key)
    if (out) return out
    const phase = (I & 1) + 2 * (J & 1)
    const known = []
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue
        const np = ((I + di) & 1) + 2 * ((J + dj) & 1)
        if (np < phase) for (const s of blockSlots(seed, p, I + di, J + dj)) known.push(s)
      }
    }
    const r = makeRng(seed, 'block', I, J)
    const cells = []
    for (let j = 0; j < p.B; j++) {
      for (let i = 0; i < p.B; i++) {
        const ci = I * p.B + i
        const cj = J * p.B + j
        const jr = makeRng(seed, 'slot', ci, cj)
        cells.push({ x: (ci + 0.15 + 0.7 * jr()) * p.a - p.L / 2, y: (cj + 0.15 + 0.7 * jr()) * p.a - p.L / 2 })
      }
    }
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[cells[i], cells[j]] = [cells[j], cells[i]]
    }
    out = []
    const near = new Float64Array(p.n)
    for (const c of cells) {
      near.fill(p.cap)
      for (const list of [known, out]) {
        for (const s of list) {
          const d = Math.hypot(s.x - c.x, s.y - c.y)
          if (d < near[s.vi]) near[s.vi] = d
        }
      }
      let best = -1
      let vi = 0
      for (let k = 0; k < p.n; k++) {
        const score = near[k] + r() * 1e-3
        if (score > best) { best = score; vi = k }
      }
      out.push({ x: c.x, y: c.y, vi })
    }
    p.blocks.set(key, out)
    return out
  }

  function slotsIn(seed, n, area) {
    const p = slotPlan(seed, n)
    const out = []
    const h = p.L / 2
    for (let J = Math.floor((area.y + h) / p.L); J <= Math.floor((area.y + area.h + h) / p.L); J++) {
      for (let I = Math.floor((area.x + h) / p.L); I <= Math.floor((area.x + area.w + h) / p.L); I++) {
        for (const s of blockSlots(seed, p, I, J)) {
          if (s.x >= area.x && s.x < area.x + area.w && s.y >= area.y && s.y < area.y + area.h) out.push(s)
        }
      }
    }
    return out
  }

  // Grid offsets around a slot, nearest first, tried until the vector fits.
  const NUDGES = []
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) NUDGES.push([i, j])
  NUDGES.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))

  // ---- Lane router -------------------------------------------------------
  // Every chunk is a grid of lanes LANE units apart. Traces run only along
  // lanes (horizontal or vertical), one trace per lane node, so two traces in
  // the same corridor always end up side by side one lane apart. Vectors,
  // section buttons and the skeleton spine are obstacles; each pin keeps its
  // way out reserved until it is wired. A trace may cross another only at a
  // right angle on straight stretches, and that crossing becomes a bridge.
  const SIDE = CHUNK / LANE + 1
  const NODES = SIDE * SIDE
  const CELL_SHIFT = 1
  const CELLS = Math.ceil(SIDE / (1 << CELL_SHIFT))
  const DX = [1, 0, -1, 0]
  const DY = [0, 1, 0, -1]
  const DIAG = [SIDE + 1, SIDE - 1, -SIDE + 1, -SIDE - 1]
  const STEP = 4
  const CHEAP = 3
  const BEND = 14
  const CROSS = 70
  const CORRIDOR = 4
  const LEAF_REACH = 80
  const PIN_BUDGET = 1500
  // Heuristic per coarse cell: 2 x the lane cost (a greedy A*: far fewer
  // states explored, routes still short and tidy).
  const HEUR = (8 * STEP) >> (2 - CELL_SHIFT)
  const H = 1
  const V = 2
  const TURN = 4
  const SOLID = 8
  let shared = null

  function buffers() {
    if (!shared) {
      const S = NODES * 4
      shared = {
        dist: new Int32Array(S),
        stamp: new Int32Array(S),
        prev: new Int32Array(S),
        goal: new Int32Array(S),
        closed: new Int32Array(S),
        field: new Uint16Array(CELLS * CELLS),
        tgt: new Int32Array(0),
        isSrc: new Int32Array(0),
        search: 0,
        heap: new Int32Array(1 << 16),
      }
    }
    return shared
  }

  const axisBit = d => (d & 1 ? V : H)

  function exitDirs(nx, ny) {
    const out = []
    if (nx > 0) out.push(0)
    if (nx < 0) out.push(2)
    if (ny > 0) out.push(1)
    if (ny < 0) out.push(3)
    return out
  }

  function crossable(G, m, d) {
    const { occ, bits, own } = G
    const b = bits[m]
    if (occ[m] <= 0 || (b !== H && b !== V) || b === axisBit(d)) return false
    const i = m % SIDE
    const j = (m - i) / SIDE
    if (i < 2 || j < 2 || i > SIDE - 3 || j > SIDE - 3) return false
    for (let k = 0; k < 4; k++) {
      const q = m + DIAG[k]
      if (occ[q] === 0 ? own[q] === 0 : occ[q] > 0 && (bits[q] === H || bits[q] === V)) continue
      return false
    }
    return true
  }

  // Corridor lanes (every CORRIDOR lanes) and lanes right next to a parallel
  // trace are cheaper: traces gather into evenly spaced bundles.
  function cheap(G, m, d, i, j) {
    if ((d & 1 ? i : j) % CORRIDOR === 0) return true
    const { occ, bits } = G
    const off = d & 1 ? 1 : SIDE
    const ab = d & 1 ? V : H
    const a = m + off
    const b = m - off
    return (a < NODES && occ[a] > 0 && (bits[a] & (ab | TURN)) === ab) || (b >= 0 && occ[b] > 0 && (bits[b] & (ab | TURN)) === ab)
  }

  function openSpot(G, n) {
    const i = n % SIDE
    const j = (n - i) / SIDE
    if (i < 4 || j < 4 || i > SIDE - 5 || j > SIDE - 5) return false
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const q = n + dy * SIDE + dx
        if (G.occ[q] !== 0 || G.own[q] !== 0) return false
      }
    }
    return true
  }

  // A* over (node, heading) from the pins in `src`. Goals: the pins flagged
  // in B.tgt (their coarse cells seed a Manhattan field used as heuristic);
  // with `leaf`, any open spot where a via can be dropped.
  function routeGrid(G, src, leaf, budget) {
    const B = buffers()
    const id = ++B.search
    const { dist, stamp, prev, goal, closed, field, tgt, isSrc } = B
    const { occ, own, pinHead, pinNext, pinUsed, pinMask, pinNode } = G
    const S4 = NODES * 4
    let heap = B.heap
    let size = 0
    for (const p of src) isSrc[p] = id
    field.fill(leaf ? 1 : 0x3fff)
    if (!leaf) {
      for (let q = 0; q < G.npins; q++) {
        if (tgt[q] !== id) continue
        const n = pinNode[q]
        const ti = n % SIDE
        field[(((n - ti) / SIDE) >> CELL_SHIFT) * CELLS + (ti >> CELL_SHIFT)] = 1
      }
      for (let j = 0; j < CELLS; j++) {
        for (let i = 0; i < CELLS; i++) {
          const n = j * CELLS + i
          let v = field[n]
          if (i > 0 && field[n - 1] + 1 < v) v = field[n - 1] + 1
          if (j > 0 && field[n - CELLS] + 1 < v) v = field[n - CELLS] + 1
          field[n] = v
        }
      }
      for (let j = CELLS - 1; j >= 0; j--) {
        for (let i = CELLS - 1; i >= 0; i--) {
          const n = j * CELLS + i
          let v = field[n]
          if (i < CELLS - 1 && field[n + 1] + 1 < v) v = field[n + 1] + 1
          if (j < CELLS - 1 && field[n + CELLS] + 1 < v) v = field[n + CELLS] + 1
          field[n] = v
        }
      }
    }
    const relax = (m, nd, cost, from, g, f) => {
      const s = m * 4 + nd
      if (stamp[s] === id && dist[s] <= cost) return
      stamp[s] = id
      dist[s] = cost
      prev[s] = from
      goal[s] = g
      if (size >= heap.length) {
        const bigger = new Int32Array(heap.length * 2)
        bigger.set(heap)
        heap = B.heap = bigger
      }
      let k = size++
      const key = f * S4 + s
      while (k > 0) {
        const up = (k - 1) >> 1
        if (heap[up] <= key) break
        heap[k] = heap[up]
        k = up
      }
      heap[k] = key
    }
    for (const p of src) {
      for (let d = 0; d < 4; d++) if (pinMask[p] & (1 << d)) relax(pinNode[p], d, 0, -1, -1, 0)
    }
    let pops = 0
    while (size && pops++ < budget) {
      const key = heap[0]
      const last = heap[--size]
      let k = 0
      for (;;) {
        let c = 2 * k + 1
        if (c >= size) break
        if (c + 1 < size && heap[c + 1] < heap[c]) c++
        if (heap[c] >= last) break
        heap[k] = heap[c]
        k = c
      }
      heap[k] = last
      const s = key % S4
      if (closed[s] === id) continue
      closed[s] = id
      const cost = dist[s]
      const n = s >> 2
      const d = s & 3
      if (goal[s] >= 0 || (leaf && cost >= 4 * STEP && openSpot(G, n))) {
        const path = [n]
        let t = s
        while (prev[t] >= 0) {
          t = prev[t]
          path.push(t >> 2)
        }
        path.reverse()
        return { path, pin: goal[s] }
      }
      if (leaf && cost > LEAF_REACH) continue
      const straightOnly = prev[s] < 0 || own[n] !== 0 || occ[n] > 0 || occ[n - DY[d] * SIDE - DX[d]] > 0
      const i = n % SIDE
      const j = (n - i) / SIDE
      for (let nd = 0; nd < 4; nd++) {
        if (nd === ((d + 2) & 3) || (straightOnly && nd !== d)) continue
        const ni = i + DX[nd]
        const nj = j + DY[nd]
        if (ni < 0 || nj < 0 || ni >= SIDE || nj >= SIDE) continue
        const m = nj * SIDE + ni
        const turn = nd === d ? 0 : BEND
        const inward = 1 << ((nd + 2) & 3)
        if (!leaf) {
          for (let q = pinHead[m]; q >= 0; q = pinNext[q]) {
            if (tgt[q] === id && !pinUsed[q] && pinMask[q] & inward) relax(m, nd, cost + STEP + turn, s, q, cost + STEP + turn)
          }
        }
        const o = occ[m]
        if (o === 0) {
          const w = own[m] - 1
          if (w >= 0) {
            if (isSrc[w] === id) {
              if (!(pinMask[w] & (1 << nd))) continue
            } else if (leaf || tgt[w] !== id || pinUsed[w] || !(pinMask[w] & inward)) continue
          }
          const g = cost + turn + (cheap(G, m, nd, ni, nj) ? CHEAP : STEP)
          relax(m, nd, g, s, -1, g + (field[(nj >> CELL_SHIFT) * CELLS + (ni >> CELL_SHIFT)] - 1) * HEUR)
        } else if (o > 0 && nd === d && own[n] === 0 && prev[s] >= 0 && crossable(G, m, nd)) {
          const g = cost + STEP + CROSS
          relax(m, nd, g, s, -1, g + (field[(nj >> CELL_SHIFT) * CELLS + (ni >> CELL_SHIFT)] - 1) * HEUR)
        }
      }
    }
    return null
  }

  function generateChunk(seed, cx, cy, lib, sk) {
    const r = makeRng(seed, cx, cy)
    const x0 = cx * CHUNK
    const y0 = cy * CHUNK
    const area = { x: x0, y: y0, w: CHUNK, h: CHUNK }
    const key = `${cx}:${cy}`
    const inside = (x, y) => x > x0 && x < x0 + CHUNK && y > y0 && y < y0 + CHUNK

    // ---- Placement (rectangles, in units) ----
    const verts = []
    const blocked = sk.keepOut.filter(b => overlaps(inflate(b, GAP), area)).map(b => inflate(b, GAP))
    for (const n of sk.nodes) {
      if (!overlaps(inflate(n, NODE_CLEAR), area)) continue
      verts.push({
        id: 'n:' + n.id,
        kind: 'node',
        box: n,
        pins: n.pins.filter(p => inside(p.x, p.y)).map(p => ({ x: p.x, y: p.y, dirs: exitDirs(p.nx, p.ny) })),
      })
    }
    const ports = chunkPorts(seed, cx, cy, sk)
    for (const p of ports) {
      const sx = p.x + p.nx * PORT_STUB
      const sy = p.y + p.ny * PORT_STUB
      const port = { id: p.id, kind: 'port', box: { x: p.x, y: p.y, w: 0, h: 0 }, pins: [{ x: p.x, y: p.y, dirs: exitDirs(p.nx, p.ny) }] }
      const via = { id: `j:${key}:${p.id}`, kind: 'via', stub: p.id, box: { x: sx, y: sy, w: 0, h: 0 }, pins: [0, 1, 2, 3].map(d => ({ x: sx, y: sy, dirs: [d] })) }
      verts.push(port, via)
      blocked.push(inflate({ x: Math.min(p.x, sx), y: Math.min(p.y, sy), w: Math.abs(sx - p.x), h: Math.abs(sy - p.y) }, VIA_CLEAR))
    }

    // Big vectors first: they are the hardest to fit.
    const slots = slotsIn(seed, lib.length, area)
      .sort((a, b) => lib[b.vi].w * lib[b.vi].h - lib[a.vi].w * lib[a.vi].h || a.y - b.y || a.x - b.x)
    let placed = 0
    for (const slot of slots) {
      const v = lib[slot.vi]
      const flip = v.flip && r() < 0.5
      const nx = Math.floor((CHUNK - 2 * MARGIN - v.w) / GRID) + 1
      const ny = Math.floor((CHUNK - 2 * MARGIN - v.h) / GRID) + 1
      const bi = Math.round((slot.x - v.w / 2 - x0 - MARGIN) / GRID)
      const bj = Math.round((slot.y - v.h / 2 - y0 - MARGIN) / GRID)
      let box = null
      for (const [di, dj] of NUDGES) {
        const i = Math.min(nx - 1, Math.max(0, bi + di))
        const j = Math.min(ny - 1, Math.max(0, bj + dj))
        const b = { x: x0 + MARGIN + GRID * i, y: y0 + MARGIN + GRID * j, w: v.w, h: v.h }
        if (!blocked.some(o => overlaps(b, o))) { box = b; break }
      }
      if (!box) continue
      blocked.push(inflate(box, GAP))
      verts.push({
        id: `i:${key}:${placed++}`,
        kind: 'item',
        v: v.id,
        flip,
        box,
        pins: v.pins.map(p => ({ x: box.x + (flip ? v.w - p.x : p.x), y: box.y + p.y, dirs: exitDirs(flip ? -p.nx : p.nx, p.ny) })),
      })
    }
    const viaTarget = 4 + Math.floor(r() * 4)
    let vias = 0
    for (let attempt = 0; attempt < 60 && vias < viaTarget; attempt++) {
      const x = x0 + MARGIN + 2 + Math.floor(r() * (CHUNK - 2 * MARGIN - 4))
      const y = y0 + MARGIN + 2 + Math.floor(r() * (CHUNK - 2 * MARGIN - 4))
      const box = { x, y, w: 0, h: 0 }
      if (blocked.some(b => overlaps(inflate(box, 0.01), b))) continue
      blocked.push(inflate(box, VIA_CLEAR + 1))
      verts.push({ id: `j:${key}:${vias++}`, kind: 'via', box, pins: [0, 1, 2, 3].map(d => ({ x, y, dirs: [d] })) })
    }

    // ---- Lane grid ----
    const gi = x => Math.round((x - x0) / LANE)
    const gj = y => Math.round((y - y0) / LANE)
    const nodeAt = (x, y) => gj(y) * SIDE + gi(x)
    const occ = new Int32Array(NODES)
    const bits = new Uint8Array(NODES)
    const own = new Int32Array(NODES)
    const owner = new Int32Array(NODES)
    const blockNode = (n, who) => {
      if (occ[n] === 0) occ[n] = -1
      if (!owner[n]) owner[n] = who
    }
    function blockRect(rc, who) {
      const i0 = Math.max(0, Math.ceil((rc.x - x0) / LANE - 1e-6))
      const i1 = Math.min(SIDE - 1, Math.floor((rc.x + rc.w - x0) / LANE + 1e-6))
      const j0 = Math.max(0, Math.ceil((rc.y - y0) / LANE - 1e-6))
      const j1 = Math.min(SIDE - 1, Math.floor((rc.y + rc.h - y0) / LANE + 1e-6))
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) blockNode(j * SIDE + i, who)
    }
    for (let k = 0; k < SIDE; k++) {
      for (const n of [k, (SIDE - 1) * SIDE + k, k * SIDE, k * SIDE + SIDE - 1]) blockNode(n, -1)
    }
    for (const [a, b] of sk.spineSegs) {
      const box = inflate(segBox(a, b), SPINE_CLEAR)
      if (!overlaps(box, area)) continue
      const i0 = Math.max(0, Math.ceil((box.x - x0) / LANE))
      const i1 = Math.min(SIDE - 1, Math.floor((box.x + box.w - x0) / LANE))
      const j0 = Math.max(0, Math.ceil((box.y - y0) / LANE))
      const j1 = Math.min(SIDE - 1, Math.floor((box.y + box.h - y0) / LANE))
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (ptSeg([x0 + i * LANE, y0 + j * LANE], a, b) < SPINE_CLEAR) blockNode(j * SIDE + i, -1)
        }
      }
    }
    verts.forEach((v, k) => {
      if (v.kind === 'node') blockRect(inflate(v.box, NODE_CLEAR), k + 1)
      else if (v.kind === 'item') blockRect(v.box, k + 1)
      else if (v.kind === 'via') {
        const n = nodeAt(v.box.x, v.box.y)
        blockNode(n, k + 1)
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) blockNode(n + dy * SIDE + dx, -1)
      }
    })

    // Pins and their reserved ways out.
    const pins = []
    const pinHead = new Int32Array(NODES).fill(-1)
    const pinNext = []
    verts.forEach((v, k) => {
      v.pinIdx = v.pins.map(p => {
        const idx = pins.length
        const node = nodeAt(p.x, p.y)
        pins.push({ v: k, node, x: p.x, y: p.y, dirs: p.dirs.slice(), esc: [], used: false })
        pinNext[idx] = pinHead[node]
        pinHead[node] = idx
        return idx
      })
    })
    for (let p = 0; p < pins.length; p++) {
      const pin = pins[p]
      const me = pin.v + 1
      pin.dirs = pin.dirs.filter(d => {
        const line = []
        let i = pin.node % SIDE
        let j = (pin.node / SIDE) | 0
        for (;;) {
          i += DX[d]
          j += DY[d]
          if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return false
          const n = j * SIDE + i
          if (own[n]) return false
          if (occ[n] === -1 && owner[n] === me) {
            line.push([n, true])
            continue
          }
          if (occ[n] !== 0) return false
          line.push([n, false])
          break
        }
        for (const [n, wasBlocked] of line) {
          own[n] = p + 1
          occ[n] = 0
          pin.esc.push([n, wasBlocked])
        }
        return true
      })
    }
    for (const pin of pins) pin.mask = pin.dirs.reduce((m, d) => m | (1 << d), 0)

    // ---- Router ----
    const traces = []
    const crossings = []

    const G = { occ, bits, own, pinHead, pinNext: null, pinUsed: null, pinMask: null, pinNode: null, npins: 0 }
    const syncPins = () => {
      const n = pins.length
      if (!G.pinUsed || G.pinUsed.length < n) {
        const cap = Math.max(64, n * 2)
        const grow = (a, T) => { const b = new T(cap); if (a) b.set(a.subarray(0, Math.min(a.length, cap))); return b }
        G.pinNext = grow(G.pinNext, Int32Array)
        G.pinUsed = grow(G.pinUsed, Uint8Array)
        G.pinMask = grow(G.pinMask, Uint8Array)
        G.pinNode = grow(G.pinNode, Int32Array)
      }
      for (let q = G.npins; q < n; q++) {
        G.pinNext[q] = pinNext[q]
        G.pinMask[q] = pins[q].mask
        G.pinNode[q] = pins[q].node
        G.pinUsed[q] = pins[q].used ? 1 : 0
      }
      G.npins = n
    }
    const setUsed = (p, u) => {
      pins[p].used = u
      if (p < G.npins) G.pinUsed[p] = u ? 1 : 0
    }
    // Flags the goal pins for the next search and runs it.
    function route(src, isTarget, leaf, budget = Infinity) {
      syncPins()
      const B = buffers()
      if (B.tgt.length < pins.length) {
        B.tgt = new Int32Array(pins.length * 2)
        B.isSrc = new Int32Array(pins.length * 2)
      }
      const id = B.search + 1
      if (!leaf) {
        const srcVert = pins[src[0]].v
        let any = false
        for (let q = 0; q < pins.length; q++) {
          const t = pins[q]
          if (t.used || t.v === srcVert || !t.dirs.length || !isTarget(q)) continue
          B.tgt[q] = id
          any = true
        }
        if (!any) return null
      }
      return routeGrid(G, src, leaf, budget)
    }

    const dirBetween = (a, b) => {
      const d = b - a
      return d === 1 ? 0 : d === SIDE ? 1 : d === -1 ? 2 : 3
    }

    function releaseEscapes(p, keep) {
      for (const [n, wasBlocked] of pins[p].esc) {
        if (keep.has(n) || own[n] !== p + 1) continue
        own[n] = 0
        if (wasBlocked) occ[n] = -1
      }
    }

    function commit(path, a, b, solid) {
      const t = traces.length
      const undo = []
      const keep = new Set(path)
      const save = n => undo.push([n, occ[n], bits[n], own[n]])
      for (let k = 1; k < path.length - 1; k++) {
        const n = path[k]
        const dIn = dirBetween(path[k - 1], n)
        const dOut = dirBetween(n, path[k + 1])
        save(n)
        if (occ[n] > 0) {
          crossings.push({ node: n, over: t, under: occ[n] - 1, axis: dIn & 1 })
          occ[n] = -2
          bits[n] = H | V
          for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const q = n + dy * SIDE + dx
            if (occ[q] === 0 && own[q] === 0) {
              save(q)
              occ[q] = -1
            }
          }
        } else {
          occ[n] = t + 1
          bits[n] = (dIn === dOut ? axisBit(dIn) : H | V | TURN) | (solid ? SOLID : 0)
          own[n] = 0
        }
      }
      setUsed(a, true)
      setUsed(b, true)
      releaseEscapes(a, keep)
      releaseEscapes(b, keep)
      traces.push({ a, b, path, undo, dead: false })
      return t
    }

    // Removes a trace (when a vector has to go), restoring the lanes it took.
    function uncommit(t) {
      const tr = traces[t]
      tr.dead = true
      for (let k = tr.undo.length - 1; k >= 0; k--) {
        const [n, o, bt, ow] = tr.undo[k]
        occ[n] = o
        bits[n] = bt
        own[n] = ow
      }
      for (let k = crossings.length - 1; k >= 0; k--) {
        const c = crossings[k]
        if (c.over === t) crossings.splice(k, 1)
        else if (c.under === t) {
          occ[c.node] = c.over + 1
          bits[c.node] = c.axis ? V : H
          crossings.splice(k, 1)
        }
      }
      for (const p of [tr.a, tr.b]) {
        const pin = pins[p]
        setUsed(p, false)
        for (const [n] of pin.esc) {
          if (occ[n] === 0 || occ[n] === -1) {
            occ[n] = 0
            own[n] = p + 1
          }
        }
      }
    }

    // Port stubs: straight, never crossed, wired before anything else.
    verts.forEach(v => {
      if (v.kind !== 'via' || !v.stub) return
      const port = verts.find(u => u.id === v.stub)
      const pp = port.pinIdx[0]
      const d = pins[pp].dirs[0]
      const vp = v.pinIdx.find(q => pins[q].dirs[0] === ((d + 2) & 3))
      if (pins[pp].dirs.length === 0 || vp === undefined) return
      const path = [pins[pp].node]
      while (path[path.length - 1] !== pins[vp].node) path.push(path[path.length - 1] + DY[d] * SIDE + DX[d])
      if (path.slice(1, -1).some(n => occ[n] !== 0)) return
      commit(path, pp, vp, true)
    })

    // ---- Growth: one network from the skeleton or the link toward the center ----
    const inNet = verts.map(() => 0)
    const ownLink = linkPort(seed, cx, cy, sk)
    const roots = verts.map((v, k) => k).filter(k => verts[k].kind === 'node' && verts[k].pinIdx.some(p => pins[p].dirs.length))
    if (!roots.length) {
      const link = verts.findIndex(v => v.stub && v.stub === ownLink)
      const stubs = verts.map((v, k) => k).filter(k => verts[k].stub && traces.some(t => pins[t.b].v === k))
      if (link >= 0 && stubs.includes(link)) roots.push(link)
      else if (stubs.length) roots.push(stubs.sort((a, b) => Math.hypot(verts[a].box.x, verts[a].box.y) - Math.hypot(verts[b].box.x, verts[b].box.y))[0])
      else {
        const first = verts.findIndex(v => v.kind === 'item')
        if (first >= 0) roots.push(first)
      }
    }
    for (const k of roots) inNet[k] = 1
    const hasStub = new Set(traces.map(t => pins[t.b].v))
    const center = k => [verts[k].box.x + verts[k].box.w / 2, verts[k].box.y + verts[k].box.h / 2]
    let pending = verts.map((v, k) => k).filter(k => !inNet[k] && (verts[k].kind === 'item' || (verts[k].kind === 'via' && (!verts[k].stub || hasStub.has(k)))))
    const netTarget = q => inNet[pins[q].v] && verts[pins[q].v].kind !== 'port'
    for (let pass = 0; pass < 3 && pending.length; pass++) {
      const failed = []
      let grew = false
      while (pending.length) {
        const net = verts.map((v, k) => k).filter(k => inNet[k])
        let best = 0
        let bestD = Infinity
        pending.forEach((k, idx) => {
          const [ax, ay] = center(k)
          for (const n of net) {
            const [bx, by] = center(n)
            const d = Math.abs(ax - bx) + Math.abs(ay - by)
            if (d < bestD) { bestD = d; best = idx }
          }
        })
        const k = pending.splice(best, 1)[0]
        const src = verts[k].pinIdx.filter(p => !pins[p].used && pins[p].dirs.length)
        const found = src.length ? route(src, netTarget, false) : null
        if (!found) {
          failed.push(k)
          continue
        }
        commit(found.path, srcOf(found.path[0], src), found.pin, false)
        inNet[k] = 1
        grew = true
      }
      if (!grew) break
      pending = failed
    }

    function srcOf(node, src) {
      return src.find(p => pins[p].node === node && !pins[p].used)
    }

    // ---- Completion: every pin of every vector ends in a trace ----
    const dead = verts.map(() => 0)
    const queue = verts.map((v, k) => k).filter(k => verts[k].kind === 'item' && inNet[k])
    for (let guard = 0; queue.length && guard < 400; guard++) {
      const k = queue.shift()
      if (dead[k]) continue
      for (const p of verts[k].pinIdx) {
        if (pins[p].used || dead[k]) continue
        if (!pins[p].dirs.length) {
          killItem(k)
          break
        }
        const found = route([p], q => inNet[pins[q].v] && !dead[pins[q].v] && verts[pins[q].v].kind !== 'port', false, PIN_BUDGET)
        if (found) {
          commit(found.path, p, found.pin, false)
          continue
        }
        const spot = route([p], null, true, PIN_BUDGET)
        if (spot) {
          const end = spot.path[spot.path.length - 1]
          const vx = x0 + (end % SIDE) * LANE
          const vy = y0 + ((end / SIDE) | 0) * LANE
          const arrive = dirBetween(spot.path[spot.path.length - 2], end)
          const vk = verts.length
          const back = (arrive + 2) & 3
          occ[end] = -1
          for (const q of DIAG) blockNode(end + q, -1)
          verts.push({ id: `j:${key}:t${vk}`, kind: 'via', box: { x: vx, y: vy, w: 0, h: 0 }, pins: [], pinIdx: [] })
          let vp = -1
          for (let d = 0; d < 4; d++) {
            const q = pins.length
            const esc = end + DY[d] * SIDE + DX[d]
            const open = d === back || (occ[esc] === 0 && own[esc] === 0)
            pins.push({ v: vk, node: end, x: vx, y: vy, dirs: open ? [d] : [], mask: open ? 1 << d : 0, esc: [], used: false })
            if (open && d !== back) {
              own[esc] = q + 1
              pins[q].esc.push([esc, false])
            }
            verts[vk].pinIdx.push(q)
            pinNext[q] = pinHead[end]
            pinHead[end] = q
            if (d === back) vp = q
          }
          commit(spot.path, p, vp, false)
          inNet[vk] = 1
          continue
        }
        killItem(k)
      }
    }

    // A via with a single trace reads as a loose end: extend it to another
    // point of the network, or drop it when no vector pin depends on it.
    const traceDegree = k => traces.reduce((n, tr) => n + (!tr.dead && (pins[tr.a].v === k || pins[tr.b].v === k) ? 1 : 0), 0)
    for (let pass = 0, k = 0; pass < 2; k = k + 1 < verts.length ? k + 1 : (pass++, 0)) {
      const v = verts[k]
      if (v.kind !== 'via' || v.stub || !inNet[k] || traceDegree(k) !== 1) continue
      const src = v.pinIdx.filter(p => !pins[p].used && pins[p].dirs.length)
      const found = src.length ? route(src, q => inNet[pins[q].v] && !dead[pins[q].v] && verts[pins[q].v].kind !== 'port', false, PIN_BUDGET) : null
      if (found) {
        commit(found.path, srcOf(found.path[0], src), found.pin, false)
        continue
      }
      const t = traces.findIndex(tr => !tr.dead && (pins[tr.a].v === k || pins[tr.b].v === k))
      const other = pins[traces[t].a].v === k ? pins[traces[t].b].v : pins[traces[t].a].v
      if (verts[other].kind === 'item') continue
      uncommit(t)
      inNet[k] = 0
    }

    function killItem(k) {
      dead[k] = 1
      for (let t = 0; t < traces.length; t++) {
        const tr = traces[t]
        if (tr.dead || (pins[tr.a].v !== k && pins[tr.b].v !== k)) continue
        uncommit(t)
        const other = pins[tr.a].v === k ? pins[tr.b].v : pins[tr.a].v
        if (verts[other].kind === 'item' && !dead[other]) queue.push(other)
      }
    }

    // ---- Output ----
    const isAlive = k => {
      const v = verts[k]
      if (dead[k] || !(inNet[k] || v.kind === 'port')) return false
      return true
    }
    const live = traces
      .map((tr, t) => ({ tr, t }))
      .filter(({ tr }) => !tr.dead && isAlive(pins[tr.a].v) && isAlive(pins[tr.b].v) && (inNet[pins[tr.a].v] || inNet[pins[tr.b].v]))
    const liveSet = new Set(live.map(x => x.t))
    const degree = new Map()
    for (const { tr } of live) for (const p of [tr.a, tr.b]) degree.set(pins[p].v, (degree.get(pins[p].v) || 0) + 1)

    const at = n => [x0 + (n % SIDE) * LANE, y0 + ((n / SIDE) | 0) * LANE]
    const cornerTurn = new Map()
    for (const { tr } of live) {
      const p = tr.path
      for (let k = 1; k < p.length - 1; k++) {
        const d1 = dirBetween(p[k - 1], p[k])
        const d2 = dirBetween(p[k], p[k + 1])
        if (d1 !== d2) cornerTurn.set(p[k], d1 * 4 + d2)
      }
    }
    const out = live.map(({ tr, t }) => {
      const p = tr.path
      const pts = [at(p[0])]
      const radii = []
      for (let k = 1; k < p.length - 1; k++) {
        const d1 = dirBetween(p[k - 1], p[k])
        const d2 = dirBetween(p[k], p[k + 1])
        if (d1 === d2) continue
        const wx = DX[d2] - DX[d1]
        const wy = DY[d2] - DY[d1]
        let depth = 0
        for (let q = p[k] + wy * SIDE + wx; cornerTurn.get(q) === d1 * 4 + d2; q += wy * SIDE + wx) depth++
        pts.push(at(p[k]))
        radii.push(FILLET + depth * LANE)
      }
      pts.push(at(p[p.length - 1]))
      return { id: `${key}:${t}`, a: verts[pins[tr.a].v].id, b: verts[pins[tr.b].v].id, pts, r: radii }
    })

    const bridges = []
    const alive = crossings.filter(c => liveSet.has(c.over) && liveSet.has(c.under))
    const seen = new Set()
    const byNode = new Map(alive.map(c => [c.node, c]))
    for (const c of alive) {
      if (seen.has(c.node)) continue
      const group = []
      const stack = [c]
      seen.add(c.node)
      while (stack.length) {
        const g = stack.pop()
        group.push(g)
        for (let d = 0; d < 4; d++) {
          const q = byNode.get(g.node + DY[d] * SIDE + DX[d])
          if (q && !seen.has(q.node) && q.axis === c.axis) {
            seen.add(q.node)
            stack.push(q)
          }
        }
      }
      const xs = group.map(g => at(g.node)[0])
      const ys = group.map(g => at(g.node)[1])
      const along = c.axis ? ys : xs
      const across = c.axis ? xs : ys
      bridges.push({
        id: `${key}:b${bridges.length}`,
        axis: c.axis ? 'v' : 'h',
        a0: Math.min(...across),
        a1: Math.max(...across),
        b0: Math.min(...along),
        b1: Math.max(...along),
        lines: [...new Map(group.map(g => [g.over, { p: c.axis ? at(g.node)[0] : at(g.node)[1], id: `${key}:${g.over}` }])).values()],
      })
    }

    const keptVerts = verts.filter((v, k) => isAlive(k) && degree.get(k))
    return {
      key,
      cx,
      cy,
      items: keptVerts.filter(v => v.kind === 'item').map(v => ({ id: v.id, v: v.v, flip: v.flip, ...v.box })),
      vias: keptVerts.filter(v => v.kind === 'via').map(v => ({ id: v.id, x: v.box.x, y: v.box.y })),
      traces: out,
      bridges,
      ports: ports.map(p => ({ id: p.id, x: p.x, y: p.y })),
      dropped: verts.filter((v, k) => v.kind === 'item' && !keptVerts.includes(v)).length,
      pins: pins
        .filter(p => verts[p.v].kind === 'item' && keptVerts.includes(verts[p.v]))
        .map(p => ({ x: p.x, y: p.y, used: p.used })),
    }
  }

  function portChunks(portId) {
    const [, dir, cx, cy] = portId.split(':')
    const x = Number(cx)
    const y = Number(cy)
    return dir === 'v' ? [`${x - 1}:${y}`, `${x}:${y}`] : [`${x}:${y - 1}`, `${x}:${y}`]
  }

  // Chunks are wired independently, so a port may be used on one side only.
  // Once both chunks around a port are active, the orphan trace is removed
  // together with whatever it leaves dangling (leaf vias, unconnected items).
  // The result depends only on which chunks are active, never on their order.
  function createWorld({ seed, library, skeleton }) {
    const cache = new Map()
    const active = new Map()

    function raw(cx, cy) {
      const k = `${cx}:${cy}`
      let c = cache.get(k)
      if (!c) {
        c = generateChunk(seed, cx, cy, library, skeleton)
        cache.set(k, c)
      }
      return c
    }

    const usesPort = (live, id) => [...live.traces.values()].some(t => t.a === id || t.b === id)

    function prune(live, removed) {
      for (;;) {
        const degree = new Map()
        for (const t of live.traces.values()) for (const id of [t.a, t.b]) degree.set(id, (degree.get(id) || 0) + 1)
        let changed = false
        for (const v of live.vias.values()) {
          if ((degree.get(v.id) || 0) >= 1) continue
          live.vias.delete(v.id)
          if (removed) removed.vias.push(v.id)
          for (const t of live.traces.values()) {
            if (t.a !== v.id && t.b !== v.id) continue
            live.traces.delete(t.id)
            if (removed) removed.traces.push(t.id)
          }
          changed = true
        }
        for (const it of live.items.values()) {
          if (degree.get(it.id)) continue
          live.items.delete(it.id)
          if (removed) removed.items.push(it.id)
          changed = true
        }
        if (!changed) return
      }
    }

    function dropPort(live, id, removed) {
      for (const t of live.traces.values()) {
        if (t.a !== id && t.b !== id) continue
        live.traces.delete(t.id)
        if (removed) removed.traces.push(t.id)
      }
      prune(live, removed)
    }

    return {
      seed,
      skeleton,
      raw,
      isActive: (cx, cy) => active.has(`${cx}:${cy}`),
      activate(cx, cy) {
        const ch = raw(cx, cy)
        const removed = { traces: [], items: [], vias: [] }
        if (active.has(ch.key)) return null
        const live = {
          traces: new Map(ch.traces.map(t => [t.id, t])),
          items: new Map(ch.items.map(i => [i.id, i])),
          vias: new Map(ch.vias.map(v => [v.id, v])),
        }
        active.set(ch.key, live)
        const sink = k => (k === ch.key ? null : removed)
        const queue = [ch.key]
        while (queue.length) {
          const k = queue.pop()
          const [kx, ky] = k.split(':').map(Number)
          const here = active.get(k)
          for (const p of raw(kx, ky).ports) {
            const other = portChunks(p.id).find(o => o !== k)
            const there = active.get(other)
            if (!there) continue
            const mine = usesPort(here, p.id)
            const theirs = usesPort(there, p.id)
            if (mine && !theirs) {
              dropPort(here, p.id, sink(k))
              queue.push(k)
            } else if (theirs && !mine) {
              dropPort(there, p.id, sink(other))
              queue.push(other)
            }
          }
        }
        return {
          added: {
            key: ch.key,
            cx,
            cy,
            items: [...live.items.values()],
            vias: [...live.vias.values()],
            traces: [...live.traces.values()],
            ports: ch.ports,
            bridges: ch.bridges,
            pins: ch.pins,
          },
          removed,
        }
      },
      chunksIn(view) {
        const out = []
        const c0 = Math.floor(view.x / CHUNK)
        const c1 = Math.floor((view.x + view.w) / CHUNK)
        const r0 = Math.floor(view.y / CHUNK)
        const r1 = Math.floor((view.y + view.h) / CHUNK)
        for (let cy = r0; cy <= r1; cy++) {
          for (let cx = c0; cx <= c1; cx++) {
            const rect = { x: cx * CHUNK, y: cy * CHUNK, w: CHUNK, h: CHUNK }
            out.push({ cx, cy, d: rectGap(rect, { x: 0, y: 0, w: 0, h: 0 }) })
          }
        }
        return out.sort((a, b) => a.d - b.d)
      },
    }
  }

  function fillet(pts, radii = FILLET) {
    const f = n => Math.round(n * 100) / 100
    const P = p => `${f(p[0])} ${f(p[1])}`
    if (pts.length < 3) return { d: `M${P(pts[0])}L${P(pts[pts.length - 1])}`, samples: pts.slice() }
    let d = `M${P(pts[0])}`
    const samples = [pts[0]]
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1]
      const c = pts[i]
      const n = pts[i + 1]
      const l1 = Math.hypot(c[0] - a[0], c[1] - a[1])
      const l2 = Math.hypot(n[0] - c[0], n[1] - c[1])
      const rr = Math.min(typeof radii === 'number' ? radii : radii[i - 1] ?? FILLET, l1 / 2, l2 / 2)
      const s = [c[0] + ((a[0] - c[0]) * rr) / l1, c[1] + ((a[1] - c[1]) * rr) / l1]
      const e = [c[0] + ((n[0] - c[0]) * rr) / l2, c[1] + ((n[1] - c[1]) * rr) / l2]
      d += `L${P(s)}Q${P(c)} ${P(e)}`
      const mid = [0.25 * s[0] + 0.5 * c[0] + 0.25 * e[0], 0.25 * s[1] + 0.5 * c[1] + 0.25 * e[1]]
      samples.push(s, mid, e)
    }
    const end = pts[pts.length - 1]
    d += `L${P(end)}`
    samples.push(end)
    return { d, samples }
  }

  function createGraph() {
    const verts = new Map()
    const edges = new Map()

    function vert(id, kind, box) {
      let v = verts.get(id)
      if (!v) {
        v = { id, kind, x: box.x, y: box.y, w: box.w, h: box.h, cx: box.x + box.w / 2, cy: box.y + box.h / 2, adj: [] }
        verts.set(id, v)
      }
      return v
    }

    function addEdge(id, a, b, pts, meta) {
      const { samples } = fillet(pts, meta.r || FILLET)
      const cum = [0]
      for (let i = 1; i < samples.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]))
      }
      const e = { id, a, b, samples, cum, len: cum[cum.length - 1], dead: false, ...meta }
      edges.set(id, e)
      verts.get(a).adj.push(e)
      verts.get(b).adj.push(e)
    }

    function removeEdge(id) {
      const e = edges.get(id)
      if (!e) return
      e.dead = true
      edges.delete(id)
      for (const vid of [e.a, e.b]) {
        const v = verts.get(vid)
        if (v) v.adj = v.adj.filter(x => x !== e)
      }
    }

    return {
      verts,
      edges,
      addSkeleton(sk) {
        for (const n of sk.nodes) vert('n:' + n.id, 'node', n)
        for (const s of sk.spine) addEdge('s:' + s.b, 'n:' + s.a, 'n:' + s.b, s.pts, { spine: true, r: 1.2 })
      },
      apply({ added, removed }) {
        for (const id of removed.traces) removeEdge(id)
        for (const id of [...removed.items, ...removed.vias]) verts.delete(id)
        for (const it of added.items) {
          const v = vert(it.id, 'item', it)
          v.vec = it.v
          v.flip = !!it.flip
        }
        for (const j of added.vias) vert(j.id, 'via', j)
        for (const p of added.ports) vert(p.id, 'port', { x: p.x, y: p.y, w: 0, h: 0 })
        for (const t of added.traces) addEdge(t.id, t.a, t.b, t.pts, { r: t.r })
      },
      bfs(target) {
        const dist = new Map([[target, 0]])
        const queue = [target]
        for (let q = 0; q < queue.length; q++) {
          const id = queue[q]
          const d = dist.get(id)
          for (const e of verts.get(id).adj) {
            const o = e.a === id ? e.b : e.a
            if (!dist.has(o)) {
              dist.set(o, d + 1)
              queue.push(o)
            }
          }
        }
        return dist
      },
      pointAt(e, s) {
        const { cum, samples } = e
        if (s <= 0) return samples[0]
        if (s >= e.len) return samples[samples.length - 1]
        let lo = 0
        let hi = cum.length - 1
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1
          if (cum[mid] <= s) lo = mid
          else hi = mid
        }
        const t = (s - cum[lo]) / (cum[hi] - cum[lo] || 1)
        const a = samples[lo]
        const b = samples[hi]
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      },
    }
  }

  return {
    CHUNK,
    VECTOR_SCALE,
    hash,
    randomSeed,
    prepareLibrary,
    prepareSkeleton,
    generateChunk,
    createWorld,
    createGraph,
    fillet,
  }
}

export const World = factory(globalThis)
World.source = factory.toString()
