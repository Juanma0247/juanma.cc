// Exercise animations drawn with one articulated figure so every exercise shares
// the same body, proportions, camera, floor and colors.
// Angles are absolute degrees: 0 points down, 90 forward (+x), 180 up, -90 back.
// A pose sets the hip (x, y), torso (t), head (hd), spine curve (c), limbs
// (ua/fa arm, th/sh leg, ft foot; N near side, F far side) or IK targets
// (handN, footF...: [x, y], or [joint, dx, dy] relative to a joint) with bend
// signs (ebN, kbF...). Keyframes are joined with a cyclic monotone cubic
// spline, so motion keeps its speed through a pose and only stops where it
// reverses, and they are sampled into SMIL values so limbs never stretch.

const L = { torso: 40, neck: 13, ua: 23, fa: 21, th: 29, sh: 28, ft: 9 }
const GROUND = 142
const BASE = { x: 120, y: 82, t: 180, c: 0, sw: 0, pw: 0, se: 0, uaN: 6, faN: 14, uaF: -4, faF: 8, thN: 3, shN: -1, thF: -3, shF: -2, ebN: -1, ebF: -1, kbN: 1, kbF: 1 }
const STEP = new Set(['ebN', 'ebF', 'kbN', 'kbF', 'face'])
const LIMBS = ['uaF', 'faF', 'thF', 'shF', 'ftF', 'thN', 'shN', 'ftN', 'uaN', 'faN']

const rad = d => d * Math.PI / 180
const dir = a => [Math.sin(rad(a)), Math.cos(rad(a))]
const add = (p, a, l) => [p[0] + dir(a)[0] * l, p[1] + dir(a)[1] * l]
const angle = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1]) * 180 / Math.PI
const wrap = a => ((a + 540) % 360) - 180

function ik(from, to, l1, l2, bend) {
  const d = Math.min(Math.max(Math.hypot(to[0] - from[0], to[1] - from[1]), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
  const alpha = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180 / Math.PI
  const a1 = angle(from, to) + bend * alpha
  return [a1, angle(add(from, a1, l1), to)]
}

function solve(pose) {
  const p = { ...BASE, ...pose }
  const hip = [p.x, p.y]
  const neck = add(hip, p.t, L.torso)
  const head = add(neck, p.hd ?? p.t, L.neck)
  const side = p.t - 90
  const lift = q => [q[0], q[1] - p.se]
  const j = { hip, neck, head, sN: lift(add(neck, side, p.sw)), sF: lift(add(neck, side, -p.sw)), pN: add(hip, side, p.pw), pF: add(hip, side, -p.pw) }
  const target = v => v.length === 3 ? [j[v[0]][0] + v[1], j[v[0]][1] + v[2]] : v
  for (const s of ['N', 'F']) {
    let [th, sh] = [p['th' + s], p['sh' + s]]
    if (p['foot' + s]) [th, sh] = ik(j['p' + s], target(p['foot' + s]), L.th, L.sh, p['kb' + s])
    j['k' + s] = add(j['p' + s], th, L.th)
    j['a' + s] = add(j['k' + s], sh, L.sh)
    j['t' + s] = add(j['a' + s], p['ft' + s] ?? sh + 90, L.ft)
  }
  for (const s of ['N', 'F']) {
    let [ua, fa] = [p['ua' + s], p['fa' + s]]
    if (p['hand' + s]) [ua, fa] = ik(j['s' + s], target(p['hand' + s]), L.ua, L.fa, p['eb' + s])
    j['e' + s] = add(j['s' + s], ua, L.ua)
    j['h' + s] = add(j['e' + s], fa, L.fa)
  }
  const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2]
  j.ctrl = add(mid, p.t + 90, p.c)
  j.face = p.face ?? 1
  return j
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Monotone cubic Hermite through the keyframes: no overshoot, zero speed only
// at holds and reversals.
function spline(vals, times, i, f) {
  const at = k => vals[k]
  const slope = (k0, k1) => (at(k1) - at(k0)) / (times[k1] - times[k0] || 1)
  const tangent = k => {
    if (k <= 0 || k >= vals.length - 1) return 0
    const d0 = slope(k - 1, k)
    const d1 = slope(k, k + 1)
    if (d0 * d1 <= 0) return 0
    const m = (d0 + d1) / 2
    return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(d0), 3 * Math.abs(d1))
  }
  const dt = times[i + 1] - times[i]
  const [p0, p1, m0, m1] = [at(i), at(i + 1), tangent(i) * dt, tangent(i + 1) * dt]
  const f2 = f * f
  const f3 = f2 * f
  return (2 * f3 - 3 * f2 + 1) * p0 + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * p1 + (f3 - f2) * m1
}

function sample(poses, times, f) {
  const cyclic = poses.length > 2 && same(poses[0], poses[poses.length - 1])
  const ext = cyclic ? [poses[poses.length - 2], ...poses, poses[1]] : [poses[0], ...poses, poses[poses.length - 1]]
  const tx = cyclic ? [times[times.length - 2] - 1, ...times, times[1] + 1] : [times[0] - 1, ...times, times[times.length - 1] + 1]
  let i = 1
  while (i < times.length - 1 && f > tx[i + 1]) i++
  const local = Math.min(Math.max((f - tx[i]) / (tx[i + 1] - tx[i] || 1), 0), 1)
  const out = {}
  for (const k of new Set(poses.flatMap(Object.keys))) {
    const raw = ext.map(p => p[k])
    const first = raw.find(v => v !== undefined) ?? BASE[k]
    const vals = raw.map(v => v ?? (k === 'hd' ? undefined : first))
    const cur = vals[i] ?? vals[i + 1]
    if (STEP.has(k) || vals.some(v => v === undefined) || typeof cur === 'string') { out[k] = local < 0.5 ? vals[i] : vals[i + 1]; continue }
    if (Array.isArray(cur)) {
      const shape = v => v.length === 3 ? v[0] : '#'
      if (!vals.every(v => Array.isArray(v) && shape(v) === shape(cur))) { out[k] = local < 0.5 ? vals[i] : vals[i + 1]; continue }
      out[k] = cur.map((c, n) => typeof c === 'string' ? c : spline(vals.map(v => v[n]), tx, i, local))
      continue
    }
    out[k] = spline(vals, tx, i, local)
  }
  if (poses.some(p => p.hd === undefined)) out.hd = undefined
  return out
}

const SEGMENTS = {
  uaF: ['sF', 'eF'], faF: ['eF', 'hF'], thF: ['pF', 'kF'], shF: ['kF', 'aF'], ftF: ['aF', 'tF'],
  thN: ['pN', 'kN'], shN: ['kN', 'aN'], ftN: ['aN', 'tN'], uaN: ['sN', 'eN'], faN: ['eN', 'hN'],
}

const r1 = v => Math.round(v * 10) / 10
const timesOf = spec => spec.times ?? spec.poses.map((_, i) => i / (spec.poses.length - 1))
const framesOf = spec => {
  const n = Math.min(Math.max(Math.round(spec.dur * 24), 36), 180)
  return Array.from({ length: n + 1 }, (_, i) => solve(sample(spec.poses, timesOf(spec), i / n)))
}

function actor(spec) {
  const { dur, straps = [], hot = [], front = false } = spec
  const frames = framesOf(spec)
  const timing = `dur="${dur}s" repeatCount="indefinite"`
  const anim = (attr, vals) => vals.every(v => v === vals[0]) ? '' : `<animate attributeName="${attr}" values="${vals.join(';')}" ${timing}/>`
  const track = (jn, k) => frames.map(f => r1(f[jn][k]))
  const line = (cls, a, b) => {
    const [x1, y1, x2, y2] = [track(a, 0), track(a, 1), track(b, 0), track(b, 1)]
    return `<line class="${cls}" x1="${x1[0]}" y1="${y1[0]}" x2="${x2[0]}" y2="${y2[0]}">` +
      anim('x1', x1) + anim('y1', y1) + anim('x2', x2) + anim('y2', y2) + '</line>'
  }
  const limb = k => {
    const far = k.endsWith('F') && !front
    const cls = `fg-limb ${far ? 'fg-far' : 'fg-near'}${hot.includes(k) ? ' fg-hot' : ''}${k.startsWith('ft') ? ' fg-foot' : ''}`
    return line(cls, ...SEGMENTS[k])
  }
  const d = frames.map(f => `M${r1(f.hip[0])} ${r1(f.hip[1])}Q${r1(f.ctrl[0])} ${r1(f.ctrl[1])} ${r1(f.neck[0])} ${r1(f.neck[1])}`)
  const torso = `<path class="fg-torso${hot.includes('torso') ? ' fg-hot' : ''}" d="${d[0]}">${anim('d', d)}</path>`
  const girdles = front ? line('fg-torso fg-girdle', 'sN', 'sF') + line('fg-torso fg-girdle', 'pN', 'pF') : ''
  const [hx, hy] = [track('head', 0), track('head', 1)]
  const head = `<circle class="fg-head" cx="${hx[0]}" cy="${hy[0]}" r="8.5">${anim('cx', hx)}${anim('cy', hy)}</circle>`
  const far = front ? [] : LIMBS.filter(k => k.endsWith('F'))
  const near = LIMBS.filter(k => !far.includes(k))
  const isArm = k => k.startsWith('ua') || k.startsWith('fa')
  return (spec.props ?? '').replaceAll('$TIMING', timing) + far.map(limb).join('') + torso + girdles +
    near.filter(k => !isArm(k)).map(limb).join('') + head + near.filter(isArm).map(limb).join('') +
    straps.map(([a, b]) => line('fg-strap', a, b)).join('') + (spec.over ?? '').replaceAll('$TIMING', timing)
}

const svg = (body, hold) => `<svg class="fg${hold ? ' fg--hold' : ''}" viewBox="0 0 240 160" aria-hidden="true">` +
  `<rect class="fg-mat" x="14" y="${GROUND - 1}" width="212" height="5" rx="2.5"/>${body}</svg>`

// Several actors side by side, each scaled about the floor line.
function scene(parts, over = '') {
  return svg(parts.map(({ spec, cx, s = 1 }) => `<g transform="translate(${r1(cx - 120 * s)} ${r1(GROUND * (1 - s))}) scale(${s})">${actor(spec)}</g>`).join('') + over,
    parts.some(p => p.spec.hold))
}

const pose = (base, extra) => ({ ...base, ...extra })
const cycle = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn((i % n) / n * 2 * Math.PI))

// Props and guides
const WALL = '<rect class="fg-prop" x="54" y="14" width="6" height="128" rx="1.5"/>'
const DOOR = '<rect class="fg-prop" x="80" y="14" width="7" height="128" rx="1.5"/>'
const CHAIR = '<g class="fg-prop"><rect x="40" y="99" width="52" height="6" rx="2"/><rect x="42" y="102" width="5" height="40" rx="1.5"/><rect x="85" y="102" width="5" height="40" rx="1.5"/><rect x="40" y="60" width="5" height="42" rx="1.5"/></g>'
const TOWEL = '<rect class="fg-towel" x="60" y="138" width="120" height="4" rx="2"/>'
const RING = '<circle class="fg-ring" cx="120" cy="96" r="38"><animate attributeName="r" values="38;54;38" $TIMING/><animate attributeName="opacity" values=".25;.65;.25" $TIMING/></circle>'
const orbit = (x, y, r, dur, ccw = false) => `<g transform="translate(${x} ${y})"><circle class="fg-guide" r="${r}"/>` +
  `<g><path class="fg-arrow" d="M${r} 0A${r} ${r} 0 0 1 0 ${r}m-4-4 4 4-4 4"/>` +
  `<animateTransform attributeName="transform" type="rotate" values="${ccw ? '360;0' : '0;360'}" dur="${dur}s" repeatCount="indefinite"/></g></g>`

// Standing, side view, facing right
const GUARD = { x: 116, y: 84, t: 176, footN: [128, 139], footF: [100, 139], uaN: 28, faN: 155, uaF: 34, faF: 162 }
const JAB = pose(GUARD, { t: 172, uaN: 86, faN: 92 })
const CROSS = pose(GUARD, { t: 166, x: 119, uaF: 84, faF: 90, uaN: 20, faN: 150 })
const HGUARD = pose(GUARD, { y: 88 })
const HOOK = pose(HGUARD, { t: 170, uaN: 80, faN: 140 })
const DUCK = pose(HGUARD, { y: 93, t: 168 })
const UPPER = pose(HGUARD, { t: 170, x: 118, uaF: 30, faF: 160, y: 86 })

function walkPose(ph) {
  const s = Math.sin(ph)
  return {
    x: 120, y: 82.5 - Math.abs(Math.cos(ph)) * 1.6, t: 182,
    thN: s * 24, shN: s * 24 - Math.max(0, -Math.cos(ph - 0.6)) * 34,
    thF: -s * 24, shF: -s * 24 - Math.max(0, Math.cos(ph - 0.6)) * 34,
    uaN: -s * 24, faN: -s * 24 + 28, uaF: s * 24, faF: s * 24 + 28,
  }
}

const MARCH_0 = { x: 120, y: 82, thN: 3, shN: -1, ftN: 92, thF: -3, shF: -2, ftF: 88, uaN: 2, faN: 72, uaF: 2, faF: 72 }
const MARCH_N = pose(MARCH_0, { thN: 62, shN: -6, ftN: 52, uaN: -24, faN: 50, uaF: 28, faF: 104 })
const MARCH_F = pose(MARCH_0, { thF: 62, shF: -6, ftF: 52, uaF: -24, faF: 50, uaN: 28, faN: 104 })

const WAIST_S = { handN: ['hip', 3, -9], handF: ['hip', 1, -9], ebN: -1, ebF: -1 }
const HINGE_UP = { x: 120, y: 82, ...WAIST_S, footN: [124, 139], footF: [121, 139] }
const HINGE_DOWN = pose(HINGE_UP, { x: 108, y: 86, t: 112, hd: 116 })

const WALL_UP = { x: 66, y: 86, hd: 182, footN: [92, 139], footF: [90, 139], handN: [80, 112], handF: [78, 113] }
const WALL_DOWN = pose(WALL_UP, { y: 102, handN: [88, 108], handF: [86, 109] })

const DOOR_A = { x: 104, y: 82, uaF: -90, faF: 180, footN: [107, 139], footF: [102, 139] }
const DOOR_B = pose(DOOR_A, { x: 114, t: 170, hd: 176, uaF: -112, faF: 174, footN: [124, 139] })

// Lying on the back, head to the left
const SUP = { x: 96, y: 134, t: -90, hd: -90, uaN: 86, faN: 90, uaF: 88, faF: 92 }
const KNEES = { footN: [124, 139], footF: [122, 139], kbN: 1, kbF: 1, ftN: 92, ftF: 92 }
const SLR_DOWN = pose(SUP, { thN: 87, shN: 87, ftN: 180, footF: [122, 139], kbF: 1, ftF: 92 })
const SLR_UP = pose(SLR_DOWN, { thN: 124, shN: 124, ftN: 214 })
const BRIDGE_DOWN = pose(SUP, KNEES)
const BRIDGE_UP = pose(BRIDGE_DOWN, { x: 89.5, y: 112, t: -57, hd: -72 })
const HAM_A = pose(SUP, { thF: 88, shF: 88, ftF: 180, thN: 150, shN: 154, ftN: 250, uaN: 150, faN: 150, uaF: 146, faF: 146 })
const HAM_B = pose(HAM_A, { thN: 166, shN: 170, ftN: 262 })
const BUG_0 = pose(SUP, { thN: 180, shN: 90, thF: 182, shF: 92, ftN: 180, ftF: 182, uaN: 180, faN: 180, uaF: 178, faF: 178 })
const BUG_N = pose(BUG_0, { uaN: 256, faN: 256, thF: 98, shF: 98, ftF: 188 })
const BUG_F = pose(BUG_0, { uaF: 256, faF: 256, thN: 98, shN: 98, ftN: 188 })

// Lying on the side and side plank
const SIDE = { x: 92, y: 128, t: -90, hd: -110, uaF: -150, faF: 120, uaN: 70, faN: 100, thF: 84, shF: 92, thN: 86, shN: 90, ftN: 176, ftF: 182 }
const SIDE_UP = pose(SIDE, { thN: 118, shN: 118, ftN: 208 })
function propped(from) {
  const neck = [56, 116]
  const t = angle(from, neck)
  const [x, y] = add(neck, t + 180, L.torso)
  return { x, y, t, hd: t - 6, uaF: 0, faF: -90, uaN: 180, faN: 180, thN: t + 180, shN: t + 180, thF: t + 181, shF: t + 181, ftN: 176, ftF: 178 }
}
const SP_DOWN = pose(propped([96, 133]), { uaN: 120, faN: 100 })
const SP_UP = propped([151, 138])

// Prone, head to the left (mirrored body: face -1)
const PRONE = { face: -1, x: 96, y: 135, t: -90, hd: -96, thN: 90, shN: 90, thF: 90, shF: 90, ftN: 178, ftF: 178, uaN: -90, faN: -90, uaF: -90, faF: -90 }
const SUPER_UP = pose(PRONE, { t: -102, hd: -112, uaN: -104, faN: -106, uaF: -104, faF: -106, thN: 96, shN: 98, thF: 95, shF: 97, ftN: 186, ftF: 186 })
const ROW_REST = pose(PRONE, { handN: ['neck', -40, 4], handF: ['neck', -39, 3], ebN: 1, ebF: 1 })
const ROW_MID = pose(ROW_REST, { t: -97, hd: -102, handN: ['neck', -10, -17], handF: ['neck', -11, -18] })
const ROW_UP = pose(ROW_REST, { t: -103, hd: -108, handN: ['neck', 21, 2], handF: ['neck', 20, 1] })

// Plank family, head to the left, on the toes (mirrored body)
const HIGH = { face: -1, x: 109, y: 113, t: -117, hd: -112, footN: [162, 136], footF: [164, 136], kbN: -1, kbF: -1, ftN: 10, ftF: 10, handN: [74, 139], handF: [76, 139], ebN: 1, ebF: 1 }
const PUSH_DOWN = pose(HIGH, { x: 105, y: 127, t: -101, hd: -98 })
const TAP_N = pose(HIGH, { handN: [80, 104] })
const TAP_F = pose(HIGH, { handF: [82, 104] })
const CLIMB_N = pose(HIGH, { y: 110, footN: [104, 132], ftN: 10 })
const CLIMB_F = pose(HIGH, { y: 110, footF: [104, 132], ftF: 10 })
const FOREARM = { face: -1, x: 101, y: 121, t: -104, hd: -100, uaN: 0, faN: -90, uaF: 2, faF: -88, footN: [158, 136], footF: [160, 136], kbN: -1, kbF: -1, ftN: 10, ftF: 10 }
const FOREARM_IN = pose(FOREARM, { y: 120 })

// Chair dips, facing right with the chair behind
const DIP_UP = { x: 90, y: 96, t: 178, hd: 175, handN: [86, 99], handF: [84, 99], ebN: -1, ebF: -1, footN: [134, 139], footF: [132, 139], kbN: 1, kbF: 1 }
const DIP_DOWN = pose(DIP_UP, { x: 94, y: 116, t: 176, hd: 172 })

// Quadruped and kneeling, head to the right
const QUAD = { x: 95, y: 109, t: 110, hd: 112, thN: 0, shN: -90, thF: 2, shF: -88, ftN: -170, ftF: -170, handN: [134, 139], handF: [136, 139], ebN: -1, ebF: -1 }
const COW = pose(QUAD, { c: -11, hd: 140 })
const CAT = pose(QUAD, { c: 13, hd: 50, y: 107 })
const KNEEL = { x: 82, y: 118, t: 72, hd: 66, thN: 46, shN: -90, thF: 47, shF: -89, ftN: -170, ftF: -170, handN: [168, 139], handF: [166, 139], ebN: 1, ebF: 1 }
const KNEEL_IN = pose(KNEEL, { y: 115, t: 78 })

// Front view: N is the figure's left, drawn on the right
const FRONT = { sw: 12, pw: 7, hd: 180, thN: 4, shN: 2, thF: -4, shF: -2, ftN: 90, ftF: -90 }
const armsOut = th => ({ ...FRONT, x: 120, y: 82, se: 1.2 + Math.sin(th) * 1.2, uaN: 90 + Math.sin(th) * 9, faN: 96 + Math.sin(th - 0.4) * 9, uaF: -90 - Math.sin(th) * 9, faF: -96 - Math.sin(th - 0.4) * 9 })
const NECK_C = { ...FRONT, x: 120, y: 82, uaN: 8, faN: 4, uaF: -8, faF: -4 }
const hipCircle = th => ({
  ...FRONT, x: 120 + Math.cos(th) * 7, y: 83 + Math.sin(th) * 1.2, t: 180 + Math.cos(th) * 7, hd: 180,
  footN: [130, 139], footF: [110, 139], kbN: 1, kbF: -1, handN: ['pN', 3, -7], handF: ['pF', -3, -7], ebN: 1, ebF: -1,
})
const SEAT = { ...FRONT, x: 120, y: 127, thN: 80, shN: -82, thF: -80, shF: 82, ftN: 0, ftF: 0, handN: ['kN', 0, -4], handF: ['kF', 0, -4], ebN: 1, ebF: -1 }
const SEAT_IN = pose(SEAT, { y: 126 })

const WRIST = (() => {
  const n = 24
  const ph = Array.from({ length: n + 1 }, (_, i) => i / n * 2 * Math.PI)
  const rot = ph.map(p => r1(Math.sin(p) * 34)).join(';')
  const sx = ph.map(p => r1(0.78 + Math.cos(p) * 0.22)).join(';')
  const t = 'dur="2.6s" repeatCount="indefinite"'
  return '<g transform="translate(150 34)"><rect class="fg-panel" width="78" height="72" rx="10"/>' +
    '<line class="fg-limb fg-near fg-forearm" x1="6" y1="40" x2="34" y2="40"/>' +
    `<g transform="translate(34 40)"><g><animateTransform attributeName="transform" type="rotate" values="${rot}" ${t}/>` +
    `<g><animateTransform attributeName="transform" type="scale" values="${sx.split(';').map(v => `${v} 1`).join(';')}" ${t}/>` +
    '<path class="fg-hand" d="M0-7h12q3 0 3 3v8q0 3-3 3H0z"/><path class="fg-fingers" d="M15-5h6M15-1.5h7M15 2h7M15 5.5h5"/><line class="fg-thumb" x1="5" y1="-7" x2="12" y2="-12"/></g></g></g>' +
    orbit(52, 40, 16, 2.6, true) + '</g>'
})()

const SPECS = {
  armCircles: { poses: cycle(8, armsOut), dur: 2, front: true, hot: ['uaN', 'uaF'], over: orbit(64, 42, 7, 2, true) + orbit(176, 42, 7, 2) },
  march: { poses: [MARCH_0, MARCH_N, MARCH_0, MARCH_F, MARCH_0], dur: 2.2, hot: ['thN', 'thF'] },
  box: { poses: [GUARD, JAB, GUARD, CROSS, GUARD, GUARD], times: [0, 0.16, 0.32, 0.5, 0.68, 1], dur: 2, hot: ['uaN', 'faN', 'uaF', 'faF'] },
  hook: { poses: [HGUARD, HOOK, HGUARD, DUCK, UPPER, HGUARD, HGUARD], times: [0, 0.14, 0.3, 0.46, 0.6, 0.78, 1], dur: 2.2, hot: ['uaN', 'faN', 'uaF', 'faF'] },
  wallsit: { poses: [WALL_UP, WALL_DOWN, WALL_DOWN, WALL_UP], times: [0, 0.25, 0.8, 1], dur: 6, props: WALL, hot: ['thN', 'thF'] },
  slr: { poses: [SLR_DOWN, SLR_UP, SLR_UP, SLR_DOWN, SLR_DOWN], times: [0, 0.3, 0.55, 0.9, 1], dur: 4, props: TOWEL, hot: ['thN'] },
  bridge: { poses: [BRIDGE_DOWN, BRIDGE_UP, BRIDGE_UP, BRIDGE_DOWN, BRIDGE_DOWN], times: [0, 0.25, 0.55, 0.9, 1], dur: 4.5, props: TOWEL, hot: ['thN', 'thF', 'torso'] },
  abduction: { projected: true, poses: [SIDE, SIDE_UP, SIDE_UP, SIDE, SIDE], times: [0, 0.35, 0.5, 0.85, 1], dur: 3.2, props: TOWEL, hot: ['thN'] },
  door: { projected: true, poses: [DOOR_A, DOOR_B, DOOR_B, DOOR_A], times: [0, 0.3, 0.8, 1], dur: 5, props: DOOR, hot: ['uaF', 'torso'] },
  child: { poses: [KNEEL, KNEEL_IN, KNEEL], dur: 6, props: TOWEL, hot: ['torso'], hold: true },
  hamstring: { poses: [HAM_A, HAM_B, HAM_B, HAM_A], times: [0, 0.4, 0.75, 1], dur: 6, props: TOWEL, straps: [['hN', 'aN']], hot: ['thN'] },
  breath: { poses: [SEAT, SEAT_IN, SEAT], times: [0, 0.4, 1], dur: 10, front: true, props: RING },
  pushups: { poses: [HIGH, PUSH_DOWN, PUSH_DOWN, HIGH], times: [0, 0.45, 0.55, 1], dur: 2.8, hot: ['uaN', 'faN', 'uaF', 'faF'] },
  dips: { poses: [DIP_UP, DIP_DOWN, DIP_DOWN, DIP_UP], times: [0, 0.45, 0.55, 1], dur: 2.8, props: CHAIR, hot: ['uaN', 'faN', 'uaF', 'faF'] },
  prow: { poses: [ROW_REST, ROW_MID, ROW_UP, ROW_UP, ROW_MID, ROW_REST], times: [0, 0.15, 0.3, 0.7, 0.85, 1], dur: 4.5, props: TOWEL, hot: ['uaN', 'uaF', 'torso'] },
  taps: { poses: [HIGH, TAP_N, HIGH, TAP_F, HIGH], dur: 2.6, hot: ['torso', 'uaN', 'uaF'] },
  plank: { poses: [FOREARM, FOREARM_IN, FOREARM], dur: 4, props: TOWEL, hot: ['torso'], hold: true },
  deadBug: { poses: [BUG_0, BUG_N, BUG_0, BUG_F, BUG_0], dur: 4.4, props: TOWEL, hot: ['torso'] },
  sidePlank: { projected: true, poses: [SP_DOWN, SP_UP, SP_UP, SP_DOWN], times: [0, 0.2, 0.85, 1], dur: 6, props: TOWEL, hot: ['torso'], hold: true },
  climbers: { poses: [HIGH, CLIMB_N, HIGH, CLIMB_F, HIGH], dur: 2.8, hot: ['torso', 'thN', 'thF'] },
  superman: { poses: [PRONE, SUPER_UP, SUPER_UP, PRONE, PRONE], times: [0, 0.3, 0.6, 0.9, 1], dur: 4, props: TOWEL, hot: ['torso', 'thN', 'thF'] },
  walk: { poses: cycle(8, walkPose), dur: 1.3, hot: ['thN', 'thF', 'shN', 'shF'] },
  catcow: { poses: [QUAD, COW, COW, QUAD, CAT, CAT, QUAD], times: [0, 0.2, 0.35, 0.5, 0.7, 0.85, 1], dur: 6, props: TOWEL, hot: ['torso'] },
  hipCircles: { poses: cycle(8, hipCircle), dur: 3.2, front: true, hot: ['torso'] },
  hinge: { poses: [HINGE_UP, HINGE_DOWN, HINGE_DOWN, HINGE_UP], times: [0, 0.4, 0.55, 1], dur: 4, hot: ['thN', 'thF'] },
  neck: { poses: [NECK_C, pose(NECK_C, { hd: 218, se: 0 }), NECK_C, pose(NECK_C, { hd: 142 }), NECK_C], dur: 6, front: true, over: '<path class="fg-guide" d="M104 22A26 26 0 0 1 136 22"/>' },
}

const box = dur => () => svg(actor({ ...SPECS.box, dur }))

export const FIGURES = {
  ...Object.fromEntries(Object.entries(SPECS).map(([id, spec]) => [id, () => svg(actor(spec), spec.hold)])),
  box: box(2), boxFast: box(1.3), boxLight: box(2.8),
  hips: () => scene([{ spec: SPECS.hipCircles, cx: 66, s: 0.78 }, { spec: SPECS.hinge, cx: 172, s: 0.78 }], '<line class="fg-divider" x1="120" y1="30" x2="120" y2="128"/>'),
  neck: () => scene([{ spec: SPECS.neck, cx: 78 }], WRIST),
}

// Elbows and knees bending the wrong way, for the preview script.
export function check() {
  const issues = []
  for (const [id, spec] of Object.entries(SPECS)) {
    if (spec.front || spec.projected) continue
    const worst = {}
    for (const j of framesOf(spec)) {
      for (const s of ['N', 'F']) {
        const knee = wrap(angle(j['k' + s], j['a' + s]) - angle(j['p' + s], j['k' + s])) * j.face
        const elbow = wrap(angle(j['e' + s], j['h' + s]) - angle(j['s' + s], j['e' + s])) * j.face
        if (knee > 8) worst['knee' + s] = Math.max(worst['knee' + s] ?? 0, knee)
        if (elbow < -8) worst['elbow' + s] = Math.min(worst['elbow' + s] ?? 0, elbow)
      }
    }
    if (Object.keys(worst).length) issues.push(`${id}: ${Object.entries(worst).map(([k, v]) => `${k} ${Math.round(v)}°`).join(', ')}`)
  }
  return issues
}
