// Animations of each vector (see fx.js). Coordinates are vector units, as in
// the SVG files; fx.el(i) is the i-th element of the drawing, in file order.
// In every handler s is the stop: { x, y, t (delay in ms), dir, entry, exit }.
import { Fx } from './fx.js'

const { define } = Fx
const r2 = n => Math.round(n * 100) / 100
const P = (x, y) => [r2(x), r2(y)]
const arc = (cx, cy, r, a0, a1, n = 8) => {
  const out = []
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180
    out.push(P(cx + r * Math.cos(a), cy + r * Math.sin(a)))
  }
  return out
}
const circle = (cx, cy, r, extra = []) => {
  const angles = [...new Set([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, ...extra])].sort((a, b) => a - b)
  const pts = angles.map(a => P(cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)))
  return [...pts, pts[0]]
}
const cubic = (p0, p1, p2, p3, n = 10) => {
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    out.push(P(
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ))
  }
  return out
}
const quad = (p0, p1, p2, n = 8) => cubic(p0, [p0[0] + (2 / 3) * (p1[0] - p0[0]), p0[1] + (2 / 3) * (p1[1] - p0[1])], [p2[0] + (2 / 3) * (p1[0] - p2[0]), p2[1] + (2 / 3) * (p1[1] - p2[1])], p2, n)
const nearestX = (pts, x) => pts.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))
const at = (s, x, y, r = 0.3) => Math.hypot(s.x - x, s.y - y) <= r
const dOf = (fx, i) => fx.el(i)?.getAttribute('d') || ''
const each = (list, fn) => list.forEach(fn)

// Cantor: the pulse runs the zigzag; every coordinate point it crosses
// splits and closes again behind it. It goes only as far as the blue point
// it leaves from, so leaving downwards skips the last diagonal.
define('cantor-pairing', {
  track: [[[2, 2], [2, 5], [5, 2], [8, 2], [5, 5], [2, 8], [2, 11], [5, 8], [8, 5], [11, 2]]],
  receive(fx, s) {
    fx.squash(fx.at(s.x, s.y), s.t)
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
  },
  stop(fx, s) { fx.split(fx.at(s.x, s.y), s.t, s.dir) },
  emit(fx, s) {
    fx.pop(fx.at(s.x, s.y), s.t, { k: 1.5 })
    fx.ring(s.x, s.y, s.t)
  },
})

// Fractions: the pulse only runs the shaded three quarters of the circle
// (top, right, bottom, left, never the empty quarter) and leaves wherever
// its exit pin lies on that arc: at either end, or towards the bars from the
// right point. Each quarter it completes lights its radius.
define('fraction', {
  track: [arc(4, 4, 4, -90, 180, 18), [[8, 4], [9, 4], [11.5, 4], [14, 4]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    fractionQuarter(fx, s)
  },
  stop(fx, s) {
    fractionQuarter(fx, s)
    if (at(s, 11.5, 4)) {
      fx.pop(fx.el(4), s.t, { k: 1.12 })
      fx.tint(fx.el(6), s.t + 80)
    }
  },
  emit(fx, s) {
    fractionQuarter(fx, s)
    if (at(s, 4, 0) || at(s, 0, 4)) fx.pop(fx.el(0), s.t, { k: 1.1 })
    fx.ring(s.x, s.y, s.t)
  },
})
function fractionQuarter(fx, s) {
  for (const [x, y] of [[4, 0], [8, 4], [4, 8], [0, 4]]) {
    if (at(s, x, y, 0.05)) fx.trace(`M4 4L${x} ${y}`, s.t, { dur: 480 })
  }
}

// Hill cipher: the pulse carries the matrix into the vector. Crossing from
// the left, each row of the 2 × 2 matrix slides into its entry of the middle
// vector, which then crosses the arrow into the vector on the right; every
// element is rebuilt in its place at the end. From the right it runs
// backwards: the result returns through the arrow and the matrix reassembles.
const HILL_DOTS = [[1, 1.75, 3], [2, 3.25, 3], [3, 1.75, 5], [4, 3.25, 5]]
const HILL_MOVE = 420
define('hill-cipher', {
  track: [[[0, 4], [2.5, 4], [7.6, 4], [10.4, 4], [12.6, 4], [15, 4], [16, 4]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (!fx.passes) return
    if (s.x < 8) hillForward(fx, fx.timeAt(2.5, 4))
    else hillBackward(fx, fx.timeAt(15, 4))
  },
})
function hillForward(fx, t1) {
  const D = HILL_MOVE
  const t2 = t1 + D + 120
  const t3 = t2 + 60 + D
  const end = t3 + 200
  HILL_DOTS.forEach(([i, x], k) => fx.fly(fx.el(i), t1 + k * 40, 7.6 - x, 0, { dur: D, hold: end - (t1 + k * 40 + D) }))
  fx.pop(fx.el(5), t2 - 60, { k: 1.12 })
  fx.tint(fx.el(6), t2 - 140, { dur: 200 })
  fx.fly(fx.el(6), t2 + 60, 7.4, 0, { dur: D, hold: end - (t2 + 60 + D) })
  fx.shift(fx.el(7), t2 + 60 + D * 0.35, 0.5, 0, { dur: 320 })
  fx.pop(fx.el(8), t3 - 40, { k: 1.12 })
  fx.pop(fx.el(9), t3 - 40, { k: 1.5 })
  fx.tint(fx.el(9), t3 - 40)
}
function hillBackward(fx, t1) {
  const D = HILL_MOVE
  const t2 = t1 + D + 120
  const t3 = t2 + D
  fx.fly(fx.el(9), t1, -7.4, 0, { dur: D, hold: t3 + 200 - (t1 + D) })
  fx.shift(fx.el(7), t1 + D * 0.35, -0.5, 0, { dur: 320 })
  fx.pop(fx.el(5), t2 - 120, { k: 1.12 })
  fx.tint(fx.el(6), t2 - 120, { dur: 300 })
  HILL_DOTS.forEach(([i, x], k) => fx.fly(fx.el(i), t2 + k * 40, 7.6 - x, 0, { dur: D, back: true }))
  fx.pop(fx.el(0), t3 + 120, { k: 1.06 })
}

define('linear-system', {
  track: [[[0, 8], [6, 5], [12, 2]], [[1, 0], [6, 5], [11, 10]]],
  stop(fx, s) {
    fx.pop(fx.el(3), s.t, { k: 1.6 })
    fx.ring(6, 5, s.t, { r: 0.9 })
    fx.trace('M6 5v5M6 5H0', s.t + 40, { dur: 600 })
  },
})

// Minesweeper: the pulse walks from cell to cell and uncovers each one.
const mineCells = []
for (const y of [2, 6, 10]) for (const x of [2, 6, 10]) mineCells.push([x, y])
const mineTrack = []
for (const y of [2, 6, 10]) mineTrack.push([[2, y], [6, y], [10, y]])
for (const x of [2, 6, 10]) mineTrack.push([[x, 2], [x, 6], [x, 10]])
define('minesweeper', {
  track: mineTrack,
  jitter: true,
  receive(fx, s) { mineStep(fx, s) },
  stop(fx, s) { mineStep(fx, s) },
  emit(fx, s) {
    mineStep(fx, s)
    fx.ring(s.x, s.y, s.t + 60)
  },
})
// The mine blows up: it swells and vanishes, a flash fills its cell, two
// shock rings and eight shards fly out, and it is rebuilt afterwards.
function mineExplode(fx, t) {
  fx.explode(fx.el(12), t, { k: 2.4, hold: 620 })
  fx.explode(fx.el(11), t, { k: 2.8, spin: 45, hold: 620 })
  fx.area('M4 4h4v4H4z', t, { dur: 380 })
  fx.ring(6, 6, t, { r: 1.2, dur: 420 })
  fx.ring(6, 6, t + 90, { r: 2.2, dur: 560 })
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + Math.PI / 8
    const c = Math.cos(a)
    const n = Math.sin(a)
    fx.trace(`M${r2(6 + c * 1.3)} ${r2(6 + n * 1.3)}L${r2(6 + c * 3.1)} ${r2(6 + n * 3.1)}`, t + 30 + (k % 2) * 40, { dur: 360 })
  }
}
function mineStep(fx, s) {
  fx.area(`M${s.x - 2} ${s.y - 2}h4v4h-4z`, s.t)
  if (at(s, 6, 6)) mineExplode(fx, s.t)
  else if (at(s, 10, 2)) {
    fx.swing(fx.el(10), s.t, -14, 9.6, 1, { dur: 700 })
  } else if (at(s, 2, 6)) {
    fx.shift(fx.el(6), s.t, -0.25, 0)
    fx.shift(fx.el(7), s.t, 0.25, 0)
  } else for (const el of fx.near(s.x, s.y)) fx.pop(el, s.t, { k: 1.6 })
}

// Pendulum: crossing the pivot sets it swinging to its ghost position.
define('pendulum', {
  track: [[[2, 0], [6, 0], [10, 0]], [[6, 0], [6, 12]]],
  receive(fx, s) { fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 }) },
  stop(fx, s) { swingPendulum(fx, s.t) },
  emit(fx, s) {
    if (at(s, 6, 0)) swingPendulum(fx, s.t)
    fx.ring(s.x, s.y, s.t)
  },
})
function swingPendulum(fx, t) {
  fx.swing(fx.el(4), t, 47.6, 6, 0)
  fx.swing(fx.el(5), t, 47.6, 6, 0)
}

// Phase portrait: entering from the right the pulse falls into the attractor
// along the spiral; the spiral turns once as it reaches the center.
const spiral = [
  [12, 6],
  ...arc(6, 6, 4.5, 0, 180, 12),
  ...arc(5, 6, 3.5, 180, 360, 10).slice(1),
  ...arc(6, 6, 2.5, 0, 180, 8).slice(1),
  ...arc(5, 6, 1.5, 180, 360, 6).slice(1),
  [6, 6],
]
define('phase-spiral', {
  track: [[[6, 0], [6, 6], [6, 12]], [[0, 6], [6, 6]], spiral],
  stop(fx, s) {
    if (!at(s, 6, 6, 0.01)) return
    fx.spin(fx.el(1), s.t, 360, 6, 6, { dur: 900 })
    fx.spin(fx.el(2), s.t, 360, 6, 6, { dur: 900 })
    fx.pop(fx.el(3), s.t, { k: 1.8 })
  },
})

define('regex', {
  track: [
    [[0, 4], [2.2, 4], [3.4, 4], [4.6, 4], [5.8, 4]],
    [[5.8, 4], [6.6, 3], [7.4, 2], [7.8, 2], [8.8, 2], [9.8, 2], [10.2, 2], [11, 3], [11.8, 4]],
    [[5.8, 4], [6.6, 5], [7.4, 6], [7.8, 6], [8.8, 6], [9.8, 6], [10.2, 6], [11, 5], [11.8, 4]],
    [[11.8, 4], [14, 4]],
  ],
  jitter: true,
  stop(fx, s) {
    if (at(s, 3.4, 4)) fx.pop(fx.el(1), s.t, { k: 1.25 })
    if (at(s, 8.8, 2)) fx.pop(fx.el(3), s.t, { k: 1.3 })
    if (at(s, 8.8, 6)) fx.pop(fx.el(4), s.t, { k: 1.3 })
    if (at(s, 11.8, 4)) {
      fx.trace('M11.2 4.4c0 3.2-6.8 3.2-6.8 0', s.t, { dur: 620 })
      fx.shift(fx.el(7), s.t + 260, 0, -0.4, { dur: 300 })
    }
  },
})

// Ruffini: each column the pulse crosses lights its diagonal and result.
define('ruffini', {
  track: [[[2, 0], [2, 7], [2, 10]], [[2, 7], [4.2, 7], [7, 7], [9.8, 7], [12.6, 7], [14, 7]]],
  receive(fx, s) {
    fx.pop(fx.el(1), s.t, { k: 1.5 })
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
  },
  stop(fx, s) {
    if (at(s, 2, 7)) fx.pop(fx.el(1), s.t, { k: 1.5 })
    const col = [4.2, 7, 9.8].indexOf(s.x)
    if (col >= 0) {
      fx.trace(`M${3.6 + col * 2.8} 8.6h1.2`, s.t, { dur: 480, width: 1.4 })
      fx.trace(`M${4.6 + col * 2.8} 8.2l1.8-2.6`, s.t + 60, { dur: 480 })
    }
    if (at(s, 12.6, 7)) fx.pop(fx.el(6), s.t, { k: 1.4 })
  },
})

// Tic-tac-toe: the pulse (X, accent) plays a very fast random game against
// the machine (O). The drawn game fades while it plays, the winning row is
// struck through and everything returns afterwards.
const TTT_ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const TTT_STEP = 110
const tttCell = i => [2 + (i % 3) * 4, 2 + Math.floor(i / 3) * 4]
define('tic-tac-toe', {
  track: [
    [[4, 0], [4, 4], [4, 8], [4, 12]],
    [[8, 0], [8, 4], [8, 8], [8, 12]],
    [[0, 4], [4, 4], [8, 4], [12, 4]],
    [[0, 8], [4, 8], [8, 8], [12, 8]],
  ],
  jitter: true,
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.passes) tttGame(fx, s.t)
  },
})
function tttGame(fx, t0) {
  const board = Array(9).fill(0)
  const moves = []
  let row = null
  for (let turn = 0; turn < 9 && !row; turn++) {
    const who = turn % 2 ? 2 : 1
    const free = board.map((v, i) => (v ? -1 : i)).filter(i => i >= 0)
    const c = free[Math.floor(Math.random() * free.length)]
    board[c] = who
    moves.push([c, who])
    row = TTT_ROWS.find(l => l.every(i => board[i] === who)) || null
  }
  const tWin = t0 + 120 + moves.length * TTT_STEP
  const end = tWin + (row ? 520 : 200)
  if (fx.busy('game', end - t0 + 260)) return
  for (const i of [1, 2, 3, 4]) fx.hide(fx.el(i), t0, end - t0)
  moves.forEach(([c, who], k) => {
    const [x, y] = tttCell(c)
    const el = who === 1
      ? fx.add('path', { d: `M${x - 0.9} ${y - 0.9}l1.8 1.8M${x + 0.9} ${y - 0.9}l-1.8 1.8` }, 'accent')
      : fx.add('circle', { cx: x, cy: y, r: 1.1 }, 'line')
    fx.mark(el, t0 + 120 + k * TTT_STEP, end)
  })
  if (row) {
    const [a, b] = [tttCell(row[0]), tttCell(row[2])]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy)
    const e = 1.3 / l
    const who = board[row[0]]
    fx.trace(`M${r2(a[0] - dx * e)} ${r2(a[1] - dy * e)}L${r2(b[0] + dx * e)} ${r2(b[1] + dy * e)}`, tWin, { dur: end - tWin + 200, width: 1.4, cls: who === 1 ? 'accent' : 'line' })
  }
}

// Venn: the pulse goes through the regions themselves. In each region it
// crosses, dots are born inside the set that contains it and are absorbed by
// the pulse: from A (line dots) in A only, from B (accent dots) in B only,
// and from both sets in the intersection.
const VA = [5, 5]
const VB = [9, 5]
const VR = 4
const vd = (p, c) => Math.hypot(p[0] - c[0], p[1] - c[1])
const VENN_REGION = {
  a: p => vd(p, VA) < VR - 0.6 && vd(p, VB) > VR + 0.4,
  b: p => vd(p, VB) < VR - 0.6 && vd(p, VA) > VR + 0.4,
  ai: p => vd(p, VA) < VR - 0.6 && vd(p, VB) > VR + 0.3 && p[0] > 3.2,
  bi: p => vd(p, VB) < VR - 0.6 && vd(p, VA) > VR + 0.3 && p[0] < 10.8,
}
function vennPoint(kind) {
  for (let k = 0; k < 40; k++) {
    const p = [1.4 + Math.random() * 11.2, 1.4 + Math.random() * 7.2]
    if (VENN_REGION[kind](p)) return p
  }
  return kind[0] === 'a' ? [2.6, 4] : [11.4, 6]
}
function vennAbsorb(fx, s, kinds) {
  kinds.forEach((kind, k) => {
    fx.particle(vennPoint(kind), [s.x, s.y], s.t + k * 25, { dur: 360 + Math.random() * 120, cls: kind[0] === 'a' ? 'dot' : 'solid', r: 0.32 })
  })
}
define('venn', {
  track: [
    [[0, 5], [1, 5], [3.2, 5], [7, 5], [10.8, 5], [13, 5], [14, 5]],
    [[5, 0], [5, 1], [3.2, 5]],
    [[9, 10], [9, 9], [10.8, 5]],
  ],
  stop(fx, s) {
    if (at(s, 3.2, 5)) {
      vennAbsorb(fx, s, ['a', 'a', 'a'])
      fx.pop(fx.el(4), s.t + 40, { k: 1.8 })
    } else if (at(s, 7, 5)) {
      vennAbsorb(fx, s, ['ai', 'bi', 'ai', 'bi'])
      fx.pop(fx.el(0), s.t + 40, { k: 1.15 })
    } else if (at(s, 10.8, 5)) {
      vennAbsorb(fx, s, ['b', 'b', 'b'])
      fx.pop(fx.el(5), s.t + 40, { k: 1.8 })
    }
  },
})

// Voice: each bar the pulse crosses rings like a level meter.
const voiceBars = { 2: [3, 5], 3: [2.2, 5.8], 4: [3.2, 4.8], 5: [1.4, 6.6], 6: [2.6, 5.4], 7: [0, 8], 8: [1.8, 6.2], 9: [1, 7], 10: [3, 5], 11: [2.2, 5.8], 12: [3.4, 4.6] }
define('voice', {
  track: [[[0, 4], ...Object.keys(voiceBars).map(x => [+x, 4]), [14, 4]], [[7, 0], [7, 4], [7, 8]]],
  stop(fx, s) {
    const b = voiceBars[s.x]
    if (!b) return
    const pad = Math.min(1, (b[1] - b[0]) * 0.25)
    fx.trace(`M${s.x} 4V${r2(Math.max(-0.6, b[0] - pad))}M${s.x} 4V${r2(Math.min(8.6, b[1] + pad))}`, s.t, { dur: 420, width: 1.2 })
  },
})

define('wifi', {
  track: [[[0, 10], [6, 10], [12, 10]]],
  receive(fx, s) {
    if (at(s, 6, 10)) wifiWaves(fx, s.t)
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
  },
  stop(fx, s) { wifiWaves(fx, s.t) },
  emit(fx, s) {
    if (at(s, 6, 10)) wifiWaves(fx, s.t)
    fx.ring(s.x, s.y, s.t)
  },
})
function wifiWaves(fx, t) {
  fx.pop(fx.el(4), t, { k: 1.4 })
  fx.trace('M4.59 7.09A2 2 0 0 1 7.41 7.09', t + 60, { dur: 420 })
  fx.trace('M3.17 5.67A4 4 0 0 1 8.83 5.67', t + 150, { dur: 440 })
  fx.trace('M1.76 4.26A6 6 0 0 1 10.24 4.26', t + 240, { dur: 460, width: 1.3 })
}

define('automaton', {
  track: [
    [[0, 6], [2.2, 6], [5, 6]],
    [[5, 6], ...quad([7, 4], [9, 2.2], [11, 4]), [13, 6]],
    [[13, 6], ...quad([11, 8], [9, 9.8], [7, 8]), [5, 6]],
    [[13, 6], [15.8, 6], [18, 6]],
    [[13, 6], [13, 8.8], [13, 12]],
  ],
  stop(fx, s) {
    if (at(s, 5, 6)) {
      fx.pop(fx.el(1), s.t, { k: 1.15 })
      fx.pop(fx.el(2), s.t, { k: 1.8 })
    }
    if (at(s, 13, 6)) {
      fx.pop(fx.el(4), s.t, { k: 1.18 })
      fx.ring(13, 6, s.t, { r: 2.4, dur: 600 })
    }
  },
})

const bellLeft = cubic([0.5, 7.8], [4, 7.6], [5.6, 0.6], [8, 0.6], 12)
const bellRight = cubic([8, 0.6], [10.4, 0.6], [12, 7.6], [15.5, 7.8], 12)
// Normal distribution: the area under the curve fills behind the pulse,
// slice by slice, wherever it runs; when the pulse leaves, the filled area
// bursts outwards in small pieces.
const bellCurve = [...bellLeft, ...bellRight.slice(1)]
define('bell-curve', {
  track: [
    [[0, 8], ...bellCurve, [16, 8]],
    [[4, 8], nearestX(bellLeft, 4)],
    [[12, 8], nearestX(bellRight, 12)],
    [[8, 0], [8, 0.6]],
  ],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.passes) bellFill(fx)
  },
})
function bellFill(fx) {
  const tOut = fx.tOut
  if (fx.busy('fill', tOut + 500)) return
  const BURST = 420
  const under = fx.el(0)
  for (let i = 0; i < bellCurve.length - 1; i++) {
    const p = bellCurve[i]
    const q = bellCurve[i + 1]
    const ta = fx.timeAt(p[0], p[1])
    const tb = fx.timeAt(q[0], q[1])
    if (ta == null || tb == null) continue
    const t = Math.min(ta, tb)
    // Each slice overlaps the next a little so no seams show between them.
    const o = p[0] < q[0] ? 0.06 : -0.06
    const el = fx.add('path', { d: `M${p[0]} 8L${p[0]} ${p[1]}L${r2(q[0] + o)} ${q[1]}L${r2(q[0] + o)} 8z` }, 'area', under)
    const cx = (p[0] + q[0]) / 2 - 8
    const cy = (p[1] + q[1] + 16) / 4 - 7.2
    const l = Math.hypot(cx, cy) || 1
    const k = 0.9 + Math.random() * 0.9
    const d = Math.max(1, tOut - t)
    const T = d + BURST
    fx.drop(el, fx.animate(el, [
      { transform: 'translate(0,0)', opacity: 0 },
      { transform: 'translate(0,0)', opacity: 1, offset: Math.min(80, d) / T },
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1, offset: d / T, easing: 'cubic-bezier(.2,.8,.2,1)' },
      { transform: `translate(${r2((cx / l) * k)}px,${r2((cy / l) * k - 0.3)}px) rotate(${r2((Math.random() - 0.5) * 30)}deg)`, opacity: 0 },
    ], t, T, { easing: 'linear', fill: 'backwards' }))
    el.style.transformBox = 'fill-box'
    el.style.transformOrigin = 'center'
  }
  for (let k = 0; k < 6; k++) {
    const x = 4 + Math.random() * 8
    const from = [x, 6.6 + Math.random() * 1.2]
    const a = -Math.PI * (0.15 + Math.random() * 0.7)
    fx.particle(from, [r2(x + Math.cos(a) * 3), r2(from[1] + Math.sin(a) * 3)], tOut + 260, { dur: 420, cls: 'solid', r: 0.22 })
  }
}

// Code: crossing the center, the lines are typed one after another.
define('code', {
  track: [[[0, 4], [1.2, 4], [6, 4], [10.8, 4], [12, 4]], [[6, 0], [6, 0.6], [6, 4], [6, 7.4], [6, 8]]],
  stop(fx, s) {
    if (!at(s, 6, 4)) return
    ;['M2.4 2h4.4', 'M3.6 3.4h3.6', 'M3.6 4.8h5.2', 'M2.4 6.2h2.6'].forEach((d, k) => fx.trace(d, s.t + k * 70, { dur: 380 }))
    fx.trace('M8 3.4h1.4', s.t + 120, { dur: 300, width: 1.4 })
  },
})

// Isometric block: every edge the pulse runs along vibrates and the faces
// that share it light up while the pulse is on it. At each corner, every
// edge and face meeting there reacts too.
const CV = { t: [5, 0], r1: [10, 3], r2: [10, 9], b: [5, 12], l2: [0, 9], l1: [0, 3], c: [5, 6] }
const CUBE_FACES = [[CV.t, CV.r1, CV.c, CV.l1], [CV.l1, CV.c, CV.b, CV.l2], [CV.c, CV.r1, CV.r2, CV.b]]
const CUBE_EDGES = [[CV.t, CV.r1], [CV.r1, CV.r2], [CV.r2, CV.b], [CV.b, CV.l2], [CV.l2, CV.l1], [CV.l1, CV.t], [CV.l1, CV.c], [CV.c, CV.r1], [CV.c, CV.b]]
const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05
const faceHasEdge = (f, a, b) => f.some((p, i) => {
  const q = f[(i + 1) % f.length]
  return (same(p, a) && same(q, b)) || (same(p, b) && same(q, a))
})
function cubeVibrate(fx, a, b, t, dur, amp) {
  const el = fx.add('path', { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` }, 'accent')
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const nx = -(b[1] - a[1]) / l
  const ny = (b[0] - a[0]) / l
  const n = Math.max(4, Math.round(dur / 55))
  const frames = [{ transform: 'translate(0,0)', opacity: 0 }]
  for (let i = 1; i <= n; i++) {
    const k = i / n
    const m = i === n ? 0 : (i % 2 ? 1 : -1) * amp * (1 - k)
    frames.push({ transform: `translate(${r2(nx * m)}px,${r2(ny * m)}px)`, opacity: k < 0.8 ? 1 : (1 - k) / 0.2 })
  }
  fx.drop(el, fx.animate(el, frames, t, dur, { easing: 'linear', fill: 'backwards' }))
}
function cubeFace(fx, f, t, hold) {
  const el = fx.add('path', { d: `M${f.map(p => p.join(' ')).join('L')}z` }, 'solid', fx.el(1))
  const T = hold + 340
  fx.drop(el, fx.animate(el, [{ opacity: 0 }, { opacity: 0.28, offset: 80 / T }, { opacity: 0.28, offset: (80 + hold) / T }, { opacity: 0 }], t, T, { easing: 'ease-out', fill: 'backwards' }))
}
define('cube', {
  track: [[[5, 0], [10, 3], [10, 9], [5, 12], [0, 9], [0, 3], [5, 0]], [[0, 3], [5, 6], [10, 3]], [[5, 6], [5, 12]]],
  receive(fx, s) {
    const st = fx.stops
    for (let k = 0; k < st.length - 1; k++) {
      const a = [st[k].x, st[k].y]
      const b = [st[k + 1].x, st[k + 1].y]
      const hold = Math.max(0, st[k + 1].t - st[k].t)
      cubeVibrate(fx, a, b, st[k].t, Math.max(360, hold + 220), 0.35)
      for (const f of CUBE_FACES) if (faceHasEdge(f, a, b)) cubeFace(fx, f, st[k].t, hold)
    }
    cubeCorner(fx, s)
  },
  stop(fx, s) { cubeCorner(fx, s) },
  emit(fx, s) {
    cubeCorner(fx, s)
    fx.ring(s.x, s.y, s.t)
  },
})
function cubeCorner(fx, s) {
  const p = [s.x, s.y]
  for (const [a, b] of CUBE_EDGES) if (same(a, p) || same(b, p)) cubeVibrate(fx, a, b, s.t, 300, 0.2)
  for (const f of CUBE_FACES) if (f.some(q => same(q, p))) cubeFace(fx, f, s.t, 60)
}

define('matrix', {
  track: [[[0, 0], [3, 2], [6, 5], [9, 8], [12, 10]], [[0, 5], [3, 5], [6, 5], [9, 5], [12, 5]]],
  stop(fx, s) {
    const el = fx.at(s.x, s.y)
    if (!el) return
    fx.pop(el, s.t, { k: 1.7 })
    if (s.x === s.y + 1) fx.ring(s.x, s.y, s.t, { r: 0.8 })
  },
})

define('mountain', {
  track: [
    [[0, 10], [0.5, 10], [4, 5.72], [5, 4.5], [7.2, 6.6], [10, 1.2], [12, 4.4], [15.5, 10], [16, 10]],
    [[4, 10], [4, 5.72]],
    [[12, 10], [12, 4.4]],
    [[10, 0], [10, 1.2]],
  ],
  stop(fx, s) {
    if (!at(s, 10, 1.2)) return
    fx.pop(fx.el(2), s.t, { k: 1.25, origin: '50% 0%' })
    fx.pop(fx.el(5), s.t + 80, { k: 1.25 })
    fx.trace('M3 10c1.5-1 3.5-.8 4-1.8s1.6-2 2.6-2.6', s.t + 40, { dur: 600 })
  },
})

// Neural network: a pulse only goes through if it crosses the whole network,
// so from one input to the other it runs to the output and comes back.
// Neurons fire as it passes. Whenever it moves right to left (from the
// output towards the inputs, also on the way back between two inputs), an
// error signal runs back over all the weights with it, layer by layer
// (backpropagation), and each layer settles as it arrives.
const neurons = { in: [[2, 3], [2, 7]], hid: [[7, 1.6], [7, 5], [7, 8.4]], out: [12, 5] }
define('neural', {
  track: [
    [[0, 3], [2, 3]], [[0, 7], [2, 7]], [[12, 5], [14, 5]],
    ...neurons.in.flatMap(a => neurons.hid.map(b => [a, b])),
    ...neurons.hid.map(b => [b, neurons.out]),
  ],
  jitter: true,
  via: (entry, exit) => (entry < 2 && exit < 2 ? neurons.out : null),
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    const st = fx.stops
    const o = st.findIndex(q => q.x === neurons.out[0] && q.y === neurons.out[1])
    if (o >= 0 && o < st.length - 1) neuralBackprop(fx, st.slice(o))
  },
  stop(fx, s) {
    const el = fx.at(s.x, s.y)
    fx.pop(el, s.t, { k: 1.35 })
    fx.tint(el, s.t)
  },
})
// st: the stops from the output onwards (output, hidden, input...). Each
// layer's signal leaves when the pulse does, but never closer than LAYER ms
// to the previous one, so the waves stay readable at full speed.
function neuralBackprop(fx, st) {
  const LAYER = 190
  const t0 = st[0].t
  const t1 = Math.max(t0 + LAYER, st[1] ? st[1].t : 0)
  const t2 = Math.max(t1 + LAYER, st[2] ? st[2].t : 0)
  for (const h of neurons.hid) fx.trace(`M${neurons.out[0]} ${neurons.out[1]}L${h[0]} ${h[1]}`, t0, { dur: t1 - t0 + 240, cls: 'line', width: 0.9 })
  for (const h of neurons.hid) for (const i of neurons.in) fx.trace(`M${h[0]} ${h[1]}L${i[0]} ${i[1]}`, t1, { dur: t2 - t1 + 240, cls: 'line', width: 0.9 })
  fx.squash(fx.at(...neurons.out), t0)
  neurons.hid.forEach((h, k) => fx.squash(fx.at(...h), t1 + k * 30))
  neurons.in.forEach((p, k) => fx.squash(fx.at(...p), t2 + k * 30))
}

const routeA = cubic([2.5, 10], [5, 10], [6, 7], [8.5, 7], 8)
const routeB = cubic([8.5, 7], [11, 7], [11.5, 4], [13.5, 4], 8)
define('route', {
  track: [[[0, 10], ...routeA, ...routeB.slice(1), [14, 4], [16, 4]]],
  stop(fx, s) {
    if (at(s, 2.5, 10)) fx.shift(fx.el(2), s.t, 0, -0.7, { dur: 380 })
    if (at(s, 8.5, 7)) fx.pop(fx.el(4), s.t, { k: 1.8 })
    if (at(s, 14, 4)) fx.shift(fx.el(3), s.t, 0, -0.7, { dur: 380 })
  },
})

// Fanctal (the circular fractal of the projects page, simplified like its
// mosaic icon): the pulse runs the edges of the three recursed sectors.
// Crossing a sector, its child disk beats and then its three grandchildren,
// one after another, as if the construction repeated inwards; through the
// center, all three generations answer at once.
const FAN_SECTORS = [[-60, 0], [-180, -120], [60, 120]]
define('fanctal', {
  track: [
    [[6, 6], [9, 0.8]], arc(6, 6, 6, -60, 0, 4), [[12, 6], [6, 6]],
    [[6, 6], [3, 0.8]], arc(6, 6, 6, -120, -180, 4), [[0, 6], [6, 6]],
    [[6, 6], [9, 11.2]], arc(6, 6, 6, 60, 120, 4), [[3, 11.2], [6, 6]],
    [[3, 0], [3, 0.8]], [[9, 0], [9, 0.8]],
  ],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    fanStop(fx, s)
  },
  stop(fx, s) { fanStop(fx, s) },
  emit(fx, s) {
    fanStop(fx, s)
    fx.ring(s.x, s.y, s.t)
  },
})
function fanStop(fx, s) {
  const done = fx.__fan || (fx.__fan = new Set())
  const center = at(s, 6, 6)
  let a = (Math.atan2(s.y - 6, s.x - 6) * 180) / Math.PI
  if (a > 179.5) a -= 360
  FAN_SECTORS.forEach(([a0, a1], k) => {
    if (done.has(k)) return
    if (!center && !(a >= a0 - 0.5 && a <= a1 + 0.5)) return
    done.add(k)
    fx.pop(fx.el(4 + k), s.t, { k: 1.25 })
    for (let n = 0; n < 3; n++) fx.pop(fx.el(7 + k * 3 + n), s.t + 110 + n * 50, { k: 1.8 })
  })
}

// Kleene closure: the pulse always takes the loop once on its way through.
const loop = cubic([3.9, 4.6], [2.6, 1.4], [7.4, 1.4], [6.1, 4.6], 10)
define('sigma-star', {
  track: [
    [[0, 6], [3.2, 6]], [[6.8, 6], [10, 6]], [[5, 7.8], [5, 8]],
    [...arc(5, 6, 1.8, 180, 231.8, 3).slice(0, -1), [3.9, 4.6]],
    { pts: loop, cost: 0.25 },
    [[6.1, 4.6], ...arc(5, 6, 1.8, 308.2, 360, 3).slice(1)],
    arc(5, 6, 1.8, 0, 180, 8),
  ],
  stop(fx, s) {
    if (at(s, 6.1, 4.6)) {
      fx.pop(fx.el(1), s.t, { k: 1.2 })
      fx.shift(fx.el(2), s.t - 140, 0, -0.35, { dur: 360 })
    }
  },
})

define('sorting', {
  track: [[[0, 10], [1, 10], [3, 10], [5, 10], [6, 10], [7, 10], [9, 10], [11, 10], [12, 10]], [[11, 0], [11, 10]]],
  stop(fx, s) {
    if (at(s, 6, 10)) {
      fx.shift(fx.el(3), s.t, 2, 0, { dur: 760, hold: 0.3 })
      fx.shift(fx.el(4), s.t, -2, 0, { dur: 760, hold: 0.3 })
      return
    }
    const bar = { 1: 1, 3: 2, 9: 5, 11: 6 }[s.x]
    if (bar && s.y === 10) fx.pop(fx.el(bar), s.t, { k: 1.15, origin: '50% 100%' })
  },
})

// Stopwatch: the pulse always laps the dial clockwise from its entry to its
// exit, and the hand follows it round, then springs back to its mark.
const WATCH = { pts: arc(6, 7, 5, -90, 270, 48), oneway: true }
define('stopwatch', {
  track: [WATCH, [[6, 0], [6, 2]], [[0, 7], [1, 7]], [[12, 7], [11, 7]]],
  receive(fx, s) {
    if (at(s, 6, 0)) fx.shift(fx.el(0), s.t, 0, 0.4, { dur: 260 })
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    watchHand(fx)
  },
  emit(fx, s) {
    fx.pop(fx.el(5), s.t - 80, { k: 1.6 })
    fx.ring(s.x, s.y, s.t)
  },
})
function watchHand(fx) {
  const dial = fx.stops.filter(q => Math.abs(Math.hypot(q.x - 6, q.y - 7) - 5) < 0.05)
  if (dial.length < 2) return
  const lead = 160
  const start = dial[0].t - lead
  const dur = dial[dial.length - 1].t + 360 - start
  let prev = null
  const frames = [{ transform: 'rotate(0deg)', offset: 0 }]
  for (const q of dial) {
    let a = (Math.atan2(q.y - 7, q.x - 6) * 180) / Math.PI + 45
    if (prev == null) a = ((a + 540) % 360) - 180
    else while (a < prev - 0.01) a += 360
    prev = a
    frames.push({ transform: `rotate(${a}deg)`, offset: (q.t - start) / dur })
  }
  frames.push({ transform: `rotate(${Math.round(prev / 360) * 360}deg)`, offset: 1 })
  for (const el of [fx.el(3), fx.el(4)]) fx.animate(fx.pivot(el, 6, 7), frames, start, dur, { easing: 'linear' })
}

define('terminal', {
  track: [[[0, 0], [8, 0], [16, 0], [16, 6], [16, 12], [8, 12], [0, 12], [0, 6], [0, 0]]],
  receive(fx, s) {
    ;[3, 4, 5].forEach((i, k) => fx.pop(fx.el(i), s.t + k * 60, { k: 1.6 }))
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
  },
  emit(fx, s) {
    fx.trace('M4.4 6.4h6.2', s.t - 260, { dur: 420 })
    fx.trace('M1.6 9.6h4.6M7.4 9.6h3', s.t - 120, { dur: 420 })
    fx.pop(fx.el(9), s.t - 60, { k: 1.4 })
    fx.ring(s.x, s.y, s.t)
  },
})

// Turing tape, after the simulator in projects: a machine that complements
// bits runs while the pulse crosses. The head and its read cell stay still
// and the tape scrolls under them, one cell per step, towards where the
// pulse goes. Each step reads (the head dips and the cell lights), writes
// (the symbol under the head turns into the other one) and moves; on a blank
// it halts. Then the tape fades back to how it was drawn.
// Symbols: ring 0, dot 1, nothing for the blank.
const TAPE = { from: -1, cells: [null, 0, 1, 1, 0, 1, null] }
let tapeSeq = 0
define('turing-tape', {
  track: [[[0, 6], [2, 6], [4, 6], [6, 6], [8, 6], [10, 6], [12, 6], [14, 6], [16, 6]], [[4, 8], [4, 6]], [[12, 8], [12, 6]], [[10, 0], [10, 3], [10, 6]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    tapeRun(fx, s)
  },
  emit(fx, s) {
    if (!fx.stops.some(q => q.entry)) tapeRun(fx, s)
    fx.ring(s.x, s.y, s.t)
  },
})
function tapeRun(fx, s) {
  const exit = fx.stops.find(q => q.exit)
  const first = fx.stops[0]
  const dir = exit && exit.x < first.x - 0.01 ? -1 : exit && exit.x > first.x + 0.01 ? 1 : first.x < 8 ? 1 : -1
  const step = Math.max(300, Math.min(720, ((exit ? exit.t : fx.tOut) - s.t) / 3))
  if (fx.busy('tape', step * 5 + 900)) return
  const t0 = s.t + 40
  const head = fx.el(7)
  const SVGNS = 'http://www.w3.org/2000/svg'
  const id = `fx-tape-${++tapeSeq}`
  const strip = fx.add('g', { 'clip-path': `url(#${id})` }, '', fx.el(6))
  strip.removeAttribute('style')
  const clip = document.createElementNS(SVGNS, 'clipPath')
  clip.id = id
  const box = document.createElementNS(SVGNS, 'rect')
  for (const [k, v] of Object.entries({ x: 0, y: 4, width: 16, height: 4 })) box.setAttribute(k, v)
  clip.appendChild(box)
  strip.appendChild(clip)
  const roll = document.createElementNS(SVGNS, 'g')
  strip.appendChild(roll)
  const lines = fx.el(1).cloneNode(false)
  lines.setAttribute('d', [-8, -4, 0, 4, 8, 12, 16, 20, 24].map(x => `M${x} 4v4`).join(''))
  roll.appendChild(lines)
  const glyph = (v, k) => {
    if (v == null) return null
    const c = fx.el(v ? 3 : 2).cloneNode(false)
    c.setAttribute('cx', 4 * (TAPE.from + k) + 2)
    c.style.transformBox = 'fill-box'
    c.style.transformOrigin = 'center'
    roll.appendChild(c)
    return c
  }
  const glyphs = TAPE.cells.map(glyph)
  const at = 2 - TAPE.from
  const plan = []
  for (let k = at; TAPE.cells[k] != null; k += dir) plan.push(k)
  const T = plan.length * step + step * 0.5
  const hold = 420
  const fade = 260
  const total = T + hold + fade
  const off = ms => Math.min(1, Math.max(0, ms / total))
  const frames = [{ transform: 'translateX(0)', offset: 0 }]
  plan.forEach((k, i) => {
    const a = i * step
    const x0 = -4 * dir * i
    const x1 = -4 * dir * (i + 1)
    frames.push({ transform: `translateX(${x0}px)`, offset: off(a + step * 0.62), easing: 'cubic-bezier(.5,0,.3,1)' })
    frames.push({ transform: `translateX(${x1}px)`, offset: off(a + step) })
    const tr = t0 + a
    fx.animate(head, [{ transform: 'translateY(0)' }, { transform: 'translateY(.45px)', offset: 0.45 }, { transform: 'translateY(0)' }], tr, step * 0.4, { easing: 'ease-in-out' })
    fx.area('M8 4h4v4H8z', tr, { dur: step * 0.6 })
    const old = glyphs[k]
    const born = glyph(1 - TAPE.cells[k], k)
    const tw = tr + step * 0.22
    fx.animate(old, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], tw, step * 0.18, { easing: 'ease-in', fill: 'forwards' })
    fx.animate(born, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.35)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], tw + step * 0.12, step * 0.26, { fill: 'both' })
  })
  frames.push({ transform: `translateX(${-4 * dir * plan.length}px)`, offset: 1 })
  fx.animate(roll, frames, t0, total, { easing: 'linear', fill: 'forwards' })
  const th = t0 + plan.length * step
  fx.animate(head, [{ transform: 'translateY(0)' }, { transform: 'translateY(.45px)', offset: 0.45 }, { transform: 'translateY(0)' }], th, step * 0.4, { easing: 'ease-in-out' })
  fx.area('M8 4h4v4H8z', th, { dur: step * 0.6 })
  fx.pop(head, th + step * 0.35, { k: 1.3, origin: '50% 0%' })
  fx.ring(10, 1.4, th + step * 0.35, { r: 0.8 })
  const tf = t0 + T + hold
  fx.drop(strip, fx.animate(strip, [{ opacity: 1 }, { opacity: 1, offset: (tf - t0) / (total + 40) }, { opacity: 0 }], t0, total + 40, { easing: 'linear' }))
  for (const i of [1, 2, 3, 4, 5]) {
    fx.animate(fx.el(i), [{ opacity: 0 }, { opacity: 0, offset: (tf - t0) / total }, { opacity: 1 }], t0, total, { easing: 'linear', fill: 'backwards' })
  }
}

// Bernoulli: wherever the pulse is, a bar measures the gap between the
// curve and its tangent: it never closes except at the tangency point.
const BF = x => 6 - (0.55 * (Math.exp(0.3 * (x - 5)) - 1)) / 0.3
const BL = x => 6 - 0.55 * (x - 5)
const B_CURVE = []
for (let x = 2; x < 9.8; x += 0.6) B_CURVE.push(P(x, BF(x)))
B_CURVE.push(P(9.84, BF(9.84)), [10, 0])
define('bernoulli', {
  track: [[[0, 9], [2, 9], [2, 7.65], [2, 7.09]], [[2, 7.09], ...B_CURVE.slice(1)], [[2, 7.65], ...[3.2, 4.4, 6.2, 7.4, 8.6].map(x => P(x, BL(x))), [14, 1]]],
  stop(fx, s) {
    if (s.x <= 2.2 || s.x >= 9.8) return
    if (Math.abs(s.x - 5) < 0.31) {
      fx.pop(fx.el(4), s.t, { k: 1.8 })
      fx.ring(5, 6, s.t)
      return
    }
    fx.trace(`M${r2(s.x)} ${r2(BL(s.x))}V${r2(BF(s.x))}`, s.t, { dur: 460, width: 1.2 })
  },
})

// Arcur: the hanger swings on its hook and the price tag flutters.
define('boutique', {
  track: [
    [[8, 0], [7.9, 0.3], [7.1, 1.1], [7, 2.2], [7, 3.2]],
    [[7, 3.2], [4.3, 4.6], [1.6, 6]], [[7, 3.2], [9.7, 4.6], [12.4, 6]],
    [[0, 6], [1.6, 6], [7, 6], [12.4, 6], [14, 6]],
  ],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('swing', 1300)) return
    for (const i of [1, 2, 3]) fx.swing(fx.el(i), s.t, 7, 7, 2.2, { dur: 1200 })
    for (const i of [4, 5]) fx.swing(fx.el(i), s.t, 16, 11, 8.2, { dur: 1200 })
  },
})

// Android: the screen lights up and a notification drops in.
define('android', {
  track: [[[4, 0], [4, 0.4], [4, 1.2], [4, 7], [4, 13.6], [4, 14]], [[0, 7], [0.8, 7], [4, 7], [7.2, 7], [8, 7]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('screen', 900)) return
    fx.area('M1.6 2h4.8v9.6H1.6z', s.t, { dur: 700 })
    fx.fly(fx.el(3), s.t + 120, 0, -1.6, { back: true, dur: 460 })
    fx.trace('M2.4 5.4h3.2', s.t + 300, { dur: 380 })
    fx.trace('M2.4 6.6h2.2', s.t + 380, { dur: 380 })
  },
})

// Design (Bézier): the handles swing and the curve is redrawn over them.
const BZ = cubic([1, 8], [4, 1], [9, 9], [13, 2], 14)
define('bezier', {
  track: [[[0, 8], ...BZ, [14, 2]], [[1, 8], [4, 1], [4, 0]], [[13, 2], [9, 9], [9, 10]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('handles', 1200)) return
    fx.swing(fx.el(1), s.t, 16, 1, 8, { dur: 1100 })
    fx.swing(fx.el(3), s.t, 16, 1, 8, { dur: 1100 })
    fx.swing(fx.el(2), s.t + 120, -16, 13, 2, { dur: 1100 })
    fx.swing(fx.el(4), s.t + 120, -16, 13, 2, { dur: 1100 })
    fx.trace(dOf(fx, 5), s.t + 200, { dur: 900, width: 1.3 })
  },
  stop(fx, s) {
    if (at(s, 1, 8)) fx.pop(fx.el(6), s.t, { k: 1.6 })
    if (at(s, 13, 2)) fx.pop(fx.el(7), s.t, { k: 1.6 })
  },
})

// Binary search tree: each node the pulse visits is compared (pops), like a
// search going down a branch.
const TN = [[7, 1.6], [3.5, 5.2], [10.5, 5.2], [1.5, 9], [5.5, 9], [9, 9], [12.5, 9]]
define('binary-tree', {
  track: [[[7, 0], TN[0]], [TN[0], TN[1], TN[3]], [TN[1], TN[4]], [TN[0], TN[2], TN[5]], [TN[2], TN[6]], [[0, 9], TN[3]], [TN[6], [14, 9]]],
  stop(fx, s) {
    const n = TN.find(([x, y]) => at(s, x, y))
    if (n) fx.pop(fx.at(n[0], n[1], 0.2), s.t, { k: 1.5 })
  },
})

// Recursive concatenation: when a pulse comes in, each row is copied twice
// into the row below, so the word doubles on the way down.
function concatCopy(fx, d, y0, dxs, t) {
  for (const dx of dxs) {
    const p = fx.add('path', { d }, 'accent')
    fx.drop(p, fx.animate(p, [
      { transform: 'translate(0,0)', opacity: 1 },
      { transform: `translate(${dx}px,3px)`, opacity: 1, offset: 0.7 },
      { transform: `translate(${dx}px,3px)`, opacity: 0 },
    ], t, 520, { easing: 'cubic-bezier(.4,0,.2,1)' }))
  }
}
define('recursive-concat', {
  track: [
    [[8, 0], [8, 2]], [[6.4, 2], [8, 2], [9.6, 2]],
    [[6.4, 2], [4.8, 5]], [[9.6, 2], [11.2, 5]], [[4.8, 5], [8, 5], [11.2, 5]],
    [[4.8, 5], [1.6, 8]], [[11.2, 5], [14.4, 8]],
    [[0, 8], [1.6, 8], [4.8, 8], [8, 8], [11.2, 8], [14.4, 8], [16, 8]],
  ],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('concat', 1300)) return
    concatCopy(fx, dOf(fx, 1), 2, [-1.6, 1.6], s.t)
    fx.tint(fx.el(3), s.t + 420, { dur: 420 })
    concatCopy(fx, dOf(fx, 3), 5, [-3.2, 3.2], s.t + 480)
    fx.tint(fx.el(5), s.t + 900, { dur: 460 })
    fx.tint(fx.el(6), s.t + 900, { dur: 460 })
  },
})

// Pi: the wheel rolls exactly one turn along the line (three diameters and
// a bit) while its rim point traces the cycloid, then rolls back.
define('pi', {
  track: [[[0, 8], [2, 8], [5, 8], [8, 8], [11, 8], [11.42, 8], [16, 8]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('roll', 2000)) return
    const roll = [
      { transform: 'translate(0px,0px) rotate(0deg)' },
      { transform: 'translate(9.42px,0px) rotate(360deg)', offset: 0.5 },
      { transform: 'translate(9.42px,0px) rotate(360deg)', offset: 0.6 },
      { transform: 'translate(0px,0px) rotate(0deg)' },
    ]
    for (const i of [5, 6, 7]) fx.animate(fx.pivot(fx.el(i), 2, 6.5), roll, s.t, 1900, { easing: 'ease-in-out' })
    fx.trace(dOf(fx, 1), s.t, { dur: 2000, width: 1.1 })
    each([5, 8, 11], (x, k) => fx.trace(`M${x} 7.1v1.8`, s.t + 280 + k * 300, { dur: 360 }))
  },
})

// Crop diagnosis: a scan line sweeps the leaf; when it reaches the lesion,
// the lesion flashes and a detection box frames it.
define('crop-diagnosis', {
  track: [[[0, 6], [2.4, 6], [6, 6], [10.2, 6], [12, 6]], [[6, 12], [6, 8.6], [6, 6]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('scan', 1200)) return
    const line = fx.add('path', { d: 'M1.6 2H10.4' }, 'accent')
    fx.drop(line, fx.animate(line, [
      { transform: 'translateY(0px)', opacity: 0 },
      { transform: 'translateY(1px)', opacity: 1, offset: 0.12 },
      { transform: 'translateY(7px)', opacity: 1, offset: 0.88 },
      { transform: 'translateY(8px)', opacity: 0 },
    ], s.t, 760, { easing: 'linear' }))
    const hit = s.t + 300
    fx.pop(fx.el(6), hit, { k: 2 })
    fx.ring(7.9, 4.7, hit, { r: 0.8 })
    fx.mark(fx.add('rect', { x: 6.9, y: 3.7, width: 2, height: 2 }, 'accent'), hit + 60, hit + 700, { k: 1.3 })
  },
})

// Icfes: the pencil marks the answer of the row the pulse runs along:
// every bubble it crosses is filled, and the pencil dips as it writes.
const ICFES_X = [1.8, 4, 6.2, 8.4]
define('icfes', {
  track: [[[0, 6], ...ICFES_X.map(x => [x, 6]), [12, 6], [14, 6]], [[12, 0], [12, 1], [12, 6]]],
  stop(fx, s) {
    if (at(s, 12, 6)) {
      for (const i of [13, 14, 15, 16]) fx.shift(fx.el(i), s.t, -0.3, 0.6, { dur: 300 })
      return
    }
    if (!ICFES_X.some(x => at(s, x, 6, 0.1))) return
    const filled = fx.at(s.x, s.y, 0.1)
    if (filled && (filled.getAttribute('style') || '').includes('--v-accent')) {
      fx.pop(filled, s.t, { k: 1.5 })
      return
    }
    fx.mark(fx.add('ellipse', { cx: s.x, cy: s.y, rx: 0.8, ry: 0.5 }, 'solid'), s.t, s.t + 520, { k: 1.2 })
  },
})

// UNISMP: each step of the podium lights up as the pulse passes under it,
// and the crown on the winner jumps.
define('unismp', {
  track: [[[0, 11], [3.3, 11], [7, 11], [10.7, 11], [14, 11]], [[7, 12], [7, 11]]],
  stop(fx, s) {
    if (at(s, 3.3, 11)) fx.area('M1.4 11V7.6h3.8V11z', s.t, { dur: 520 })
    if (at(s, 10.7, 11)) fx.area('M8.8 11V8.4h3.8V11z', s.t, { dur: 520 })
    if (at(s, 7, 11)) crownJump(fx, s.t)
  },
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (at(s, 7, 12)) crownJump(fx, s.t)
  },
})
function crownJump(fx, t) {
  fx.area('M5.2 11V5.6h3.6V11z', t, { dur: 620 })
  for (const i of [3, 4, 5, 6]) fx.shift(fx.el(i), t + 60, 0, -0.9, { dur: 480 })
  each([4, 5, 6], (i, k) => fx.pop(fx.el(i), t + 260 + k * 70, { k: 1.7 }))
}

// El Cóndor: the plot map of the project. When a pulse arrives, the lot for
// sale is delimited again: its vertices are placed one by one, the outline
// is drawn between them and the lot fills. The vertices the pulse crosses
// on the boundaries answer.
const LOT = [[9, 1], [15, 2], [15, 7], [8, 6]]
define('land-map', {
  track: [
    [[0, 6], [1, 6], [4.5, 6], [8, 6], [15, 7], [16, 7]],
    [[9, 0], [9, 1], [8, 6], [6, 11], [6, 12]],
  ],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('delimit', 1300)) return
    LOT.forEach(([x, y], k) => fx.pop(fx.at(x, y, 0.2), s.t + k * 180, { k: 1.8 }))
    fx.trace('M9 1l6 1v5L8 6z', s.t + 60, { dur: 760, width: 1.2 })
    fx.area('M9 1l6 1v5L8 6z', s.t + 760, { dur: 520 })
  },
  stop(fx, s) {
    if (LOT.some(([x, y]) => at(s, x, y))) fx.ring(s.x, s.y, s.t, { r: 0.8 })
    if (at(s, 4.5, 6)) fx.area('M1 6h7l-2 5-5-1z', s.t, { dur: 420 })
  },
})

// Prevensur: the capsule opens as the pulse goes through it and spills its
// granules, then closes; the tablet answers with a bounce.
define('pharmacy', {
  track: [[[0, 4], [1, 4], [5.5, 4], [10.2, 4], [11.6, 4], [13, 4], [14, 4]]],
  stop(fx, s) {
    if (at(s, 5.5, 4)) {
      fx.shift(fx.el(1), s.t, -0.7, 0, { dur: 700, hold: 0.3 })
      fx.shift(fx.el(2), s.t, 0.7, 0, { dur: 700, hold: 0.3 })
      each([[5.5, 1], [6.3, 1.4], [5.5, 6.9]], ([x, y], k) => fx.particle([5.5, 4], [x, y], s.t + 160 + k * 60, { dur: 300, r: 0.25 }))
    }
    if (at(s, 11.6, 4)) for (const i of [6, 7, 8]) fx.shift(fx.el(i), s.t, 0, -0.6, { dur: 360 })
  },
})

// Notes: the first note writes itself, the link carries the pulse to the
// second, and the second note writes itself.
const NOTE_A = ['M1.6 3h2.4', 'M1.6 4.6h3.4', 'M1.6 7.6h2.8']
const NOTE_B = ['M9 3h2.4', 'M9 6.2h3.4', 'M9 7.6h2']
define('notes', {
  track: [[[0, 5], [0.6, 5], [3.3, 5], [5, 6.2], [7, 6.2], [9, 6.2], [10.7, 5], [13.4, 5], [14, 5]], [[7, 10], [7, 6.6], [7, 6.2]]],
  stop(fx, s) {
    if (at(s, 3.3, 5)) NOTE_A.forEach((d, k) => fx.trace(d, s.t + k * 90, { dur: 380 }))
    if (at(s, 10.7, 5)) NOTE_B.forEach((d, k) => fx.trace(d, s.t + k * 90, { dur: 380 }))
    if (at(s, 7, 6.2)) {
      fx.trace(dOf(fx, 6), s.t - 160, { dur: 520, width: 1.3 })
      fx.pop(fx.el(7), s.t - 160, { k: 1.8 })
    }
  },
})

// Music: the cups beat twice and send rings of sound out.
define('music', {
  track: [[[0, 9], [1, 9], [2.1, 8.8], [2, 7.4], ...arc(6, 6, 4, 180, 360, 12), [10, 7.4], [9.9, 8.8], [11, 9], [12, 9]], [[6, 0], [6, 2]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('beat', 900)) return
    for (const k of [0, 1]) {
      fx.pop(fx.el(2), s.t + k * 300, { k: 1.18 })
      fx.pop(fx.el(3), s.t + k * 300, { k: 1.18 })
      fx.ring(2.1, 8.8, s.t + k * 300, { r: 1.4 })
      fx.ring(9.9, 8.8, s.t + k * 300, { r: 1.4 })
    }
  },
  stop(fx, s) { if (at(s, 6, 2)) fx.tint(fx.el(1), s.t, { dur: 520 }) },
})

// Routine: the dumbbell is lifted twice (one repetition each).
define('routine', {
  track: [[[0, 3], [1.4, 3], [2.1, 3], [3.5, 3], [8, 3], [12.5, 3], [13.9, 3], [14.6, 3], [16, 3]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('lift', 1200)) return
    for (const k of [0, 1]) for (let i = 1; i <= 6; i++) fx.shift(fx.el(i), s.t + k * 560, 0, -1.1, { dur: 540 })
  },
})

// Web settings: the three knobs slide to new values and back, each
// accent bar following its knob.
const KNOBS = [[1, 4, 1.4, 1.6, 4.4, 7.8], [2, 5, 0, 4, 8.2, 3.6], [3, 6, 1.4, 6.4, 6, 9.4]]
define('web-settings', {
  track: [[[0, 4], [8.2, 4], [12, 4]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('knobs', 1100)) return
    KNOBS.forEach(([bar, knob, x0, y, from, to], k) => {
      const t = s.t + k * 90
      fx.shift(fx.el(knob), t, to - from, 0, { dur: 1000, hold: 0.35 })
      const kx = (to - x0) / (from - x0)
      fx.animate(fx.pivot(fx.el(bar), x0, y), [
        { transform: 'scaleX(1)' },
        { transform: `scaleX(${r2(kx)})`, offset: 0.25 },
        { transform: `scaleX(${r2(kx)})`, offset: 0.6 },
        { transform: 'scaleX(1)' },
      ], t, 1000, { easing: 'ease-in-out' })
    })
  },
})

// Databases: a query goes down the cylinder; each band lights as it reaches it.
const DB_BANDS = [[4.8, 'M1 4.8a4 1.4 0 0 0 8 0'], [7.2, 'M1 7.2a4 1.4 0 0 0 8 0'], [9.6, 'M1 9.6a4 1.4 0 0 0 8 0']]
define('database', {
  track: [[[5, 0], [5, 1], [5, 4.8], [5, 6], [5, 7.2], [5, 9.6], [5, 11], [5, 12]], [[0, 6], [1, 6], [5, 6], [9, 6], [10, 6]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (at(s, 5, 0)) fx.tint(fx.el(1), s.t, { dur: 520 })
  },
  stop(fx, s) {
    const band = DB_BANDS.find(([y]) => at(s, 5, y))
    if (band) fx.trace(band[1], s.t - 120, { dur: 520, width: 1.3 })
    if (at(s, 5, 6)) DB_BANDS.forEach(([, d], k) => fx.trace(d, s.t + k * 110, { dur: 480 }))
  },
})

// Docker: the accent container is lifted and set down again (a deploy),
// the ship rocks, and each container on deck answers as the pulse passes.
define('containers', {
  track: [[[0, 7], [4.2, 7], [8, 7], [11.8, 7], [16, 7]], [[8, 10], [8, 9.4], [8, 7]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('deploy', 1100)) return
    fx.shift(fx.el(8), s.t, 0, -1.4, { dur: 1000, hold: 0.3 })
    fx.shift(fx.el(9), s.t, 0, -1.4, { dur: 1000, hold: 0.3 })
    fx.shift(fx.el(1), s.t + 200, 0, 0.3, { dur: 600 })
  },
  stop(fx, s) {
    const box = { 4.2: 2, 8: 4, 11.8: 6 }[s.x]
    if (box && s.y === 7) fx.tint(fx.el(box), s.t, { dur: 460 })
  },
})

// AI: the big sparkle turns a quarter and the small ones twinkle after it.
define('sparkle', {
  track: [[[0, 7], [0.8, 7], [5, 7], [9.2, 7], [12, 7]], [[5, 12], [5, 11.2], [5, 7]]],
  stop(fx, s) {
    if (!at(s, 5, 7)) return
    fx.spin(fx.el(1), s.t - 150, 90, 5, 7, { dur: 620 })
    fx.pop(fx.el(2), s.t + 150, { k: 1.7 })
    fx.pop(fx.el(3), s.t + 300, { k: 2 })
  },
})

// Logic: each gate lights when the signal goes through it and the output
// fires.
define('logic-gates', {
  track: [
    [[0, 2], [2, 2], [4, 3]], [[0, 4], [2, 4], [4, 3]],
    [[4, 3], [6, 3], [7.4, 3], [7.4, 4], [9.6, 4], [11, 5]],
    [[8, 10], [8, 6], [9.6, 6], [11, 5]],
    [[11, 5], [13.6, 5], [16, 5]],
  ],
  stop(fx, s) {
    if (at(s, 4, 3)) fx.tint(fx.el(1), s.t - 60, { dur: 520 })
    if (at(s, 11, 5)) fx.tint(fx.el(2), s.t - 60, { dur: 520 })
    if (at(s, 13.6, 5)) {
      fx.pop(fx.el(3), s.t, { k: 1.9 })
      fx.ring(13.6, 5, s.t)
    }
  },
})

// Graphs: a breadth-first wave spreads from where the pulse enters: nodes
// answer in order of distance, and the pulse takes the shortest path.
const GN = [[1.5, 6], [4.5, 2.2], [5, 9.6], [8.5, 5.6], [11, 1.8], [12.6, 9]]
const GE = [[0, 1], [1, 3], [3, 5], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 5]]
define('graph', {
  track: [[[0, 6], GN[0]], [GN[5], [14, 9]], [[11, 0], GN[4]], ...GE.map(([a, b]) => [GN[a], GN[b]])],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('bfs', 900)) return
    GN.forEach(([x, y], i) => fx.pop(fx.el(3 + i), s.t + Math.hypot(x - s.x, y - s.y) * 45, { k: 1.7 }))
  },
  stop(fx, s) {
    const i = GN.findIndex(([x, y]) => at(s, x, y))
    if (i >= 0) fx.ring(s.x, s.y, s.t, { r: 0.8 })
  },
})

// FCEN (Bloque W, campus La Nubia): the pulse runs along the porch under
// the overhang and each column lights from the ground to the roof as it
// passes; when it arrives, the louvers of the red volume sweep from the
// ground up and the skylight in the roof flashes.
const segs = d => d.split('M').filter(Boolean).map(p => 'M' + p)
const W_COLS = [[2.77, 6.25], [4.16, 7.05], [5.54, 7.85], [6.93, 8.65]]
define('faculty', {
  track: [[[0, 6], [2.34, 6], ...W_COLS, [8.23, 9.4], [11, 11], [14.46, 9], [16, 9]], [[11, 12], [11, 11]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('louvers', 1200)) return
    const lv = segs(dOf(fx, 5))
    fx.tint(fx.el(4), s.t, { dur: 700 })
    lv.forEach((d, k) => fx.trace(d, s.t + 80 + Math.floor(k / 2) * 70, { dur: 360, width: 1.3 }))
    fx.area(dOf(fx, 7), s.t + 560, { dur: 520 })
    segs(dOf(fx, 8)).forEach((d, k) => fx.trace(d, s.t + 560 + k * 60, { dur: 320, cls: 'soft' }))
  },
  stop(fx, s) {
    const col = W_COLS.find(([x, y]) => at(s, x, y, 0.1))
    if (col) fx.trace(`M${col[0]} ${col[1]}V${r2(col[1] - 3.2)}`, s.t - 60, { dur: 460, width: 1.4 })
  },
})

// Library: a page turns over the spine when a pulse arrives, and the
// bookmark ribbon stretches from the top edge of the page and settles.
define('library', {
  track: [[[0, 5], [1, 5], [7, 5], [13, 5], [14, 5]], [[7, 10], [7, 9.2], [7, 5]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('page', 900)) return
    const page = fx.add('path', { d: 'M7 2.2C8.8 1 11.2 1 13 1.8v6.8c-1.8-.8-4.2-.8-6 .6z' }, 'fill:var(--v-fill);stroke:var(--v-accent)')
    fx.pivot(page, 7, 5)
    fx.drop(page, fx.animate(page, [
      { transform: 'scaleX(1)', opacity: 1 },
      { transform: 'scaleX(-1)', opacity: 1, offset: 0.8 },
      { transform: 'scaleX(-1)', opacity: 0 },
    ], s.t, 760, { easing: 'cubic-bezier(.4,0,.2,1)' }))
    fx.animate(fx.pivot(fx.el(5), 11, 1.3), [
      { transform: 'scaleY(1)' },
      { transform: 'scaleY(1.22)', offset: 0.45 },
      { transform: 'scaleY(1)' },
    ], s.t + 520, 460, { easing: 'ease-in-out' })
  },
})

// Git: every commit the pulse reaches pops; the merge commit rings.
define('git', {
  track: [
    [[0, 1], [2, 1], [6.8, 1], [9.8, 1], [11.6, 1], [14, 1]],
    [[9.8, 1], [8.8, 1.6], [8.2, 4.4], [7.2, 5], [6, 5], [4.8, 5], [3.6, 4.4], [3, 1.6], [2, 1]],
    [[6, 5], [6, 5.6], [6, 8]],
  ],
  stop(fx, s) {
    for (const [x, y] of [[11.6, 1], [6.8, 1], [7.2, 5], [4.8, 5]]) if (at(s, x, y)) fx.pop(fx.at(x, y), s.t, { k: 1.6 })
    if (at(s, 2, 1)) {
      fx.pop(fx.el(7), s.t, { k: 1.7 })
      fx.ring(2, 1, s.t, { r: 1.2 })
    }
  },
})

// LaTeX: «∅ ∪ ∅ = ∅» (the union of empty sets is empty). As the pulse
// reaches each symbol it flickers through two others and settles for a
// moment on its counterpart in «∞ + ∞ → ∞» (infinity plus infinity tends to
// infinity), then returns.
const G = {
  inf: (x, y) => `M${x} ${y}C${x + .4} ${y - .7} ${x + 1.4} ${y - .7} ${x + 1.4} ${y}S${x + .4} ${y + .7} ${x} ${y}S${x - 1.4} ${y - .7} ${x - 1.4} ${y}S${x - .4} ${y + .7} ${x} ${y}`,
  plus: (x, y) => `M${x - 1} ${y}h2M${x} ${y - 1}v2`,
  to: (x, y) => `M${x - 1.1} ${y}h2.2M${x + .4} ${y - .7}l.7 .7-.7 .7`,
  int: (x, y) => `M${x + .8} ${y - 1.1}c-.3-.6-1-.5-1 .3v1.6c0 .8-.7.9-1 .3`,
  root: (x, y) => `M${x - 1.2} ${y + .1}l.4-.2.6 1.2.8-2.4h.8`,
  approx: (x, y) => `M${x - 1} ${y - .4}q.5-.5 1 0t1 0M${x - 1} ${y + .4}q.5-.5 1 0t1 0`,
  le: (x, y) => `M${x + 1} ${y - 1.2}l-2 .8 2 .8M${x - 1} ${y + .9}h2`,
  times: (x, y) => `M${x - .8} ${y - .8}l1.6 1.6m0-1.6l-1.6 1.6`,
  pm: (x, y) => `M${x - 1} ${y - .3}h2M${x} ${y - 1.3}v2M${x - 1} ${y + 1.1}h2`,
  cap: (x, y) => `M${x - 1} ${y + 1.2}V${y - .2}a1 1 0 0 1 2 0V${y + 1.2}`,
  sub: (x, y) => `M${x + 1} ${y - 1}h-.9a1 1 0 0 0 0 2h.9`,
  nabla: (x, y) => `M${x - 1.1} ${y - 1}h2.2L${x} ${y + 1}z`,
  ne: (x, y) => `M${x - 1} ${y - .5}h2M${x - 1} ${y + .5}h2M${x - .6} ${y + 1.1}l1.2-2.2`,
}
const TEX_SLOTS = [[1.8, 1, 'inf'], [4.9, 2, 'plus'], [8, 3, 'inf'], [11.1, 4, 'to'], [14.2, 5, 'inf']]
const TEX_POOL = ['int', 'root', 'approx', 'le', 'times', 'pm', 'cap', 'sub', 'nabla', 'ne']
function glyph(fx, d, cls, t, dur, fadeOut = 0) {
  const p = fx.add('path', { d }, cls)
  p.style.opacity = '0'
  const frames = fadeOut ? [{ opacity: 1 }, { opacity: 1, offset: 1 - fadeOut / dur }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 1 }]
  fx.drop(p, fx.animate(p, frames, t, dur, { easing: 'linear' }))
}
define('latex', {
  track: [[[0, 4], [0.6, 4], ...TEX_SLOTS.map(([x]) => [x, 4]), [15.4, 4], [16, 4]]],
  stop(fx, s) {
    const slot = TEX_SLOTS.find(([x]) => at(s, x, 4, 0.1))
    if (!slot) return
    const [x, i, to] = slot
    const el = fx.el(i)
    const cls = (el.getAttribute('style') || '').includes('--v-accent') ? 'accent' : 'line'
    const pool = TEX_POOL.slice().sort(() => Math.random() - 0.5)
    const t = s.t - 40
    fx.hide(el, t, 900, { fade: 1 })
    glyph(fx, G[pool[0]](x, 4), cls, t, 75)
    glyph(fx, G[pool[1]](x, 4), cls, t + 75, 75)
    glyph(fx, G[to](x, 4), cls, t + 150, 970, 220)
  },
})

// Keys: as the pulse runs along the shaft, letters of a cipher come out of it
// one by one, each flickering through others before it settles; then the key
// makes a turn on its axis, like in a lock, and they are gone.
const CIPHER = {
  A: 'M0 2L.6 0 1.2 2M.25 1.3h.7', E: 'M1.1 0H0V2H1.1M0 1H.9', F: 'M0 2V0H1.1M0 1H.9', H: 'M0 0V2M1.2 0V2M0 1H1.2',
  K: 'M0 0V2M1.1 0L0 1.1 1.2 2', L: 'M0 0V2H1.1', N: 'M0 2V0L1.2 2V0', R: 'M0 2V0H.7a.55.55 0 0 1 0 1.1H0M.6 1.1L1.2 2',
  T: 'M0 0H1.2M.6 0V2', V: 'M0 0L.6 2 1.2 0', X: 'M0 0L1.2 2M1.2 0L0 2', Y: 'M0 0L.6 .9 1.2 0M.6 .9V2', Z: 'M0 0H1.2L0 2H1.2',
  4: 'M.9 2V0L0 1.3H1.2', 7: 'M0 0H1.2L.4 2',
}
const CIPHER_X = [6.9, 8.6, 10.3, 12, 13.7]
const cipher = (fx, k, x, t, dur, fade = 0) => {
  const p = fx.add('path', { d: CIPHER[k], transform: `translate(${x} .6)` }, fade ? 'accent' : 'line')
  p.style.opacity = '0'
  const frames = fade ? [{ opacity: 1 }, { opacity: 1, offset: 1 - fade / dur }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 1 }]
  fx.drop(p, fx.animate(p, frames, t, dur, { easing: 'linear' }))
}
define('keys', {
  track: [[[0, 4], [1, 4], [3.2, 4], [7.4, 4], [12, 4], [14.6, 4], [16, 4]], [[12, 4], [12, 7], [12, 8]]],
  stop(fx, s) {
    if (at(s, 3.2, 4)) fx.pop(fx.el(4), s.t, { k: 1.9 })
    const left = at(s, 7.4, 4)
    if (!(left || at(s, 12, 4)) || fx.busy('cipher', 2700)) return
    const order = left ? CIPHER_X : CIPHER_X.slice().reverse()
    const pool = Object.keys(CIPHER).sort(() => Math.random() - 0.5)
    const end = s.t + 1450
    order.forEach((x, k) => {
      const t = s.t + k * 90
      for (let j = 0; j < 4; j++) cipher(fx, pool[(k * 3 + j) % pool.length], x, t + j * 80, 80)
      cipher(fx, pool[(k * 3 + 4) % pool.length], x, t + 320, end - t - 320, 200)
    })
    for (const i of [1, 2]) fx.animate(fx.pivot(fx.el(i), 7, 4), [
      { transform: 'scaleY(1)', easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: 'scaleY(-1)', offset: 0.35 },
      { transform: 'scaleY(-1)', offset: 0.6, easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: 'scaleY(1)' },
    ], end - 100, 1200)
    fx.ring(12, 4, end + 300)
  },
})

// Sudoku: the pulse wanders across the grid (any route, through a random
// cell) and examines every cell it crosses: its box lights up and the clues
// of its row, column and box answer, as when checking a candidate.
const SU = k => r2((k + 0.5) * 4 / 3)
const SU_C = Array.from({ length: 9 }, (_, k) => SU(k))
const SU_TRACK = []
for (let j = 0; j < 9; j++) {
  const y = SU_C[j]
  SU_TRACK.push(j === 4 ? [[0, y], ...SU_C.map(x => [x, y]), [12, y]] : SU_C.map(x => [x, y]))
  SU_TRACK.push(j === 4 ? [[y, 0], ...SU_C.map(v => [y, v]), [y, 12]] : SU_C.map(v => [y, v]))
}
const suCell = v => Math.min(8, Math.max(0, Math.floor(v / (4 / 3))))
define('sudoku', {
  track: SU_TRACK,
  jitter: true,
  via: () => [SU_C[Math.floor(Math.random() * 9)], SU_C[Math.floor(Math.random() * 9)]],
  stop(fx, s) {
    if (s.x <= 0 || s.x >= 12 || s.y <= 0 || s.y >= 12) return
    const ci = suCell(s.x), cj = suCell(s.y)
    const bi = Math.floor(ci / 3), bj = Math.floor(cj / 3)
    fx.area(`M${bi * 4} ${bj * 4}h4v4h-4z`, s.t, { dur: 320 })
    for (let i = 5; i <= 19; i++) {
      const el = fx.el(i)
      const x = suCell(+el.getAttribute('cx')), y = suCell(+el.getAttribute('cy'))
      if (x === ci || y === cj || (Math.floor(x / 3) === bi && Math.floor(y / 3) === bj)) fx.pop(el, s.t, { k: 1.7, dur: 300 })
    }
    if (ci === 4 && cj === 4) fx.pop(fx.el(20), s.t, { k: 1.8 })
  },
})

// String tool (a chain): as the pulse goes along, each connecting link
// lifts out of the two links it joins, so the chain comes apart link by
// link, and then every link drops back into place and the chain rejoins.
const CH_BIG = [3.3, 9.1, 14.9, 20.7]
const CH_CON = [[6.2, 5], [12, 6], [17.8, 7]]
define('string-tool', {
  track: [[[0, 4], [1, 4], [3.3, 4], [6.2, 4], [9.1, 4], [12, 4], [14.9, 4], [17.8, 4], [20.7, 4], [23, 4], [24, 4]], [[12, 8], [12, 5.2], [12, 4]]],
  stop(fx, s) {
    const con = CH_CON.find(([x]) => at(s, x, 4, 0.1))
    if (con) {
      fx.shift(fx.el(con[1]), s.t - 40, 0, -2.9, { dur: 1100, hold: 0.45 })
      fx.ring(con[0], 4, s.t, { r: 0.8 })
    }
    const big = CH_BIG.findIndex(x => at(s, x, 4, 0.1))
    if (big >= 0) fx.tint(fx.el(1 + big), s.t, { dur: 420 })
  },
})

// Ludix (user manual): a part of a web page is cut out along the dashed line
// and pasted into the manual instead of a screenshot; it lifts a little, the
// manual lines are written around it and its button answers.
define('ludix', {
  track: [[[0, 6], [1, 6], [4, 6], [5.4, 7], [9.8, 7], [13, 7], [14, 7]], [[4, 0], [4, 1], [4, 6], [4, 11], [4, 12]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('cutout', 1300)) return
    fx.trace('M4.8 4h8.8v5H4.8z', s.t, { dur: 700, width: 1.2 })
    for (let i = 3; i <= 9; i++) fx.shift(fx.el(i), s.t + 320, 0.35, -0.35, { dur: 760, hold: 0.35 })
    ;['M2.2 2.4h3.6', 'M2.2 3.6h5', 'M2.2 9h5', 'M2.2 10h3.2'].forEach((d, k) => fx.trace(d, s.t + 420 + k * 90, { dur: 380, cls: 'soft' }))
    fx.pop(fx.el(9), s.t + 900, { k: 1.25 })
  },
})

// Chat: a message lights up in one bubble and the other one answers, its three
// dots bouncing in turn as if someone were writing.
define('chat', {
  track: [[[0, 4], [0.8, 4], [4, 4.8], [4, 7], [4, 12]], [[4, 4.8], [7.6, 7.8], [9.4, 7.8], [11.2, 7.8], [13.2, 8], [14, 8]]],
  stop(fx, s) {
    if (at(s, 4, 4.8)) {
      fx.trace('M2.4 3h4.6', s.t, { dur: 320 })
      fx.trace('M2.4 4.8h2.8', s.t + 120, { dur: 260 })
    }
    if (at(s, 9.4, 7.8) && !fx.busy('typing', 700)) {
      for (const k of [0, 1, 2]) fx.pop(fx.el(4 + k), s.t + k * 130, { k: 1.7 })
    }
  },
})

// Movies: the clapperboard. The pulse crosses the slate, the arm lifts a
// little and snaps shut on the stick, and the three takes light up in turn
// before it opens again.
const CLAP = { x: 1, y: 5, open: 16, dur: 1500, hit: 0.2 }
const TAKES = ['M1 9h4v2H1z', 'M5 9h4v2H5z', 'M9 9h4v2H9z']
define('movies', {
  track: [[[0, 9], [1, 9], [5, 9], [7, 9], [9, 9], [13, 9], [14, 9]], [[7, 9], [7, 12]]],
  receive(fx, s) {
    fx.ring(s.x, s.y, s.t - 220, { out: false, dur: 260 })
    if (fx.busy('clap', CLAP.dur + 100)) return
    const hit = s.t + CLAP.dur * CLAP.hit
    for (const i of [7, 8]) {
      fx.animate(fx.pivot(fx.el(i), CLAP.x, CLAP.y), [
        { transform: 'rotate(0deg)', easing: 'ease-out' },
        { transform: 'rotate(-3deg)', offset: 0.11, easing: 'cubic-bezier(.6,0,1,.7)' },
        { transform: `rotate(${CLAP.open}deg)`, offset: CLAP.hit, easing: 'ease-out' },
        { transform: `rotate(${CLAP.open - 2}deg)`, offset: 0.25, easing: 'ease-in' },
        { transform: `rotate(${CLAP.open}deg)`, offset: 0.3 },
        { transform: `rotate(${CLAP.open}deg)`, offset: 0.7, easing: 'cubic-bezier(.4,0,.2,1)' },
        { transform: 'rotate(0deg)' },
      ], s.t, CLAP.dur, { easing: 'linear' })
    }
    fx.trace('M1 5h12', hit, { dur: 460, width: 1.4 })
    fx.ring(13, 5, hit, { r: 0.8 })
    const order = s.x > 7 ? [2, 1, 0] : [0, 1, 2]
    order.forEach((k, i) => fx.area(TAKES[k], hit + 90 + i * 150, { dur: 480 }))
  },
})
