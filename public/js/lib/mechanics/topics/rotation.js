// Rotation of a rigid body about a fixed axis: the moment of inertia (point
// masses, the table of common shapes, the parallel-axis theorem), the torque,
// Newton's second law for rotation Στ = Iα, work and power in rotation, the
// Atwood machine with a massive pulley solved by energy, rolling down an
// incline, and two exercises where a pulley with inertia links two blocks.

import { tex } from '../core.js'
import { eq } from '../algebra.js'
import { TopicPage } from '../topicPage.js'
import { makeSetupTopic, V, num, has, pick } from '../setups.js'
import { View, arrow, mathLabel, readout, dimLine, arcAngle, rope } from '../draw.js'
import { box, puck, wheel, cmMark, polarArrow } from '../bodies.js'

const RAD = Math.PI / 180
const INERTIA = (sym, name, optional = false) => V.of('inertia', sym, name, optional, [0, Infinity])
const ENERGY = (sym, name, optional = true) => V.of('energy', sym, name, optional)
const OMEGA = (sym, name, optional = false) => ({ ...V.of('angularVelocity', sym, name, optional, [0, Infinity]) })
const ALPHA = (optional = false) => V.of('angularAcceleration', '\\alpha', 'angularAcceleration', optional)
const ACC = (sym = 'a', name = 'acceleration', optional = false) => V.of('acceleration', sym, name, optional)

// Kinematics from rest shared by the setups that accelerate.
const KIN_VARS = {
  kt: V.time('t', 'time', true),
  kd: V.length('d', 'distance', true),
  kv: V.speed('v', 'finalVelocity', true),
}
const KIN_EQS = [
  eq('k1', 'kv = a*kt', { label: '(K_1)', note: 'kinFromRest' }),
  eq('k2', 'kd = 1/2*a*kt^2', { label: '(K_2)', note: 'kinFromRest' }),
]

function fromRest(v, fallback = 2.5) {
  if (!Number.isFinite(v.a)) return null
  const a = v.a
  const T = Number.isFinite(v.kt) ? v.kt : Number.isFinite(v.kd) && a > 0 ? Math.sqrt(2 * v.kd / a) : fallback
  return { a, duration: T, s: tt => 0.5 * a * tt * tt, vel: tt => a * tt }
}

const kinPlots = (m, tk) => [
  { id: 's', title: tk('plotS', 'Distance travelled \\(s(t)\\)'), note: tk('plotSNote', ''), cfg: { xLabel: 't (s)', yLabel: 's (m)', yUnit: 'm', series: [{ fn: m.s, color: 'primary' }] } },
  { id: 'v', title: tk('plotV', 'Speed \\(v(t)\\)'), note: tk('plotVNote', ''), cfg: { xLabel: 't (s)', yLabel: 'v (m/s)', yUnit: 'm/s', series: [{ fn: m.vel, color: 'second' }], areas: [{ fn: m.vel }] } },
]

// ── Four spheres ────────────────────────────────────────────────────────────

const spheres = {
  id: 'spheres', group: 'inertia',
  vars: {
    M: V.mass('M', 'massBig'),
    m: V.mass('m', 'massSmall'),
    a: V.length('a', 'distanceA'),
    b: V.length('b', 'distanceB'),
    w: OMEGA('\\omega', 'angularVelocity', true),
    Iy: INERTIA('I_y', 'inertiaY'),
    Iz: INERTIA('I_z', 'inertiaZ'),
    Ky: ENERGY('K_{R,y}', 'kRotY'),
    Kz: ENERGY('K_{R,z}', 'kRotZ'),
  },
  order: ['M', 'm', 'a', 'b', 'w', 'Iy', 'Iz', 'Ky', 'Kz'],
  eqs: [
    eq('s1', 'Iy = 2*M*a^2', { label: '(I_y)', tex: 'I_y = \\sum m_i r_i^2 = M a^2 + M a^2 = 2 M a^2', note: 'pointsY' }),
    eq('s2', 'Iz = 2*M*a^2 + 2*m*b^2', { label: '(I_z)', tex: 'I_z = M a^2 + M a^2 + m b^2 + m b^2', note: 'pointsZ' }),
    eq('s3', 'Ky = 1/2*Iy*w^2', { label: '(K_y)', tex: 'K_{R,y} = \\tfrac12 I_y\\,\\omega^2', note: 'kRot' }),
    eq('s4', 'Kz = 1/2*Iz*w^2', { label: '(K_z)', tex: 'K_{R,z} = \\tfrac12 I_z\\,\\omega^2', note: 'kRot' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantPoints', 'Moment of inertia of point masses'),
    tag: 'I = Σ m r²',
    eqs: ['I = \\sum_i m_i r_i^2,\\qquad K_R = \\tfrac12 I\\omega^2', `I_y = ${num(v.Iy)}\\,\\text{kg}\\cdot\\text{m}^2,\\qquad I_z = ${num(v.Iz)}\\,\\text{kg}\\cdot\\text{m}^2`],
    note: tk('variantPointsNote', ''),
  }),
  motion(v) {
    if (!has(v, 'a', 'b')) return null
    const w = pick(v, 'w', 2)
    return { ...v, wDraw: w, duration: Math.min(8, Math.max(2, 2 * Math.PI / w)) }
  },
  legend: tk => [
    { color: 'second', label: tk('legendM', 'spheres M') },
    { color: 'primary', label: tk('legendm', 'spheres m') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const phi = m.wDraw * time
    const R = Math.min(w / 4, h / 2) * 0.72
    const s = R / Math.max(m.a, m.b)
    const panel = (cx, cy, axis) => {
      ctx.save()
      ctx.strokeStyle = c.muted
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      if (axis === 'y') { ctx.moveTo(cx, cy - R - 18); ctx.lineTo(cx, cy + R + 18) } else { ctx.arc(cx, cy, 4, 0, Math.PI * 2) }
      ctx.stroke()
      ctx.restore()
      const pts = axis === 'y'
        ? [[m.a * Math.cos(phi), 0, 'M', Math.sin(phi)], [-m.a * Math.cos(phi), 0, 'M', -Math.sin(phi)], [0, m.b, 'm', 0], [0, -m.b, 'm', 0]]
        : [[m.a * Math.cos(phi), m.a * Math.sin(phi), 'M', 0], [-m.a * Math.cos(phi), -m.a * Math.sin(phi), 'M', 0], [-m.b * Math.sin(phi), m.b * Math.cos(phi), 'm', 0], [m.b * Math.sin(phi), -m.b * Math.cos(phi), 'm', 0]]
      ctx.save()
      ctx.strokeStyle = c.text
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(cx + pts[0][0] * s, cy - pts[0][1] * s); ctx.lineTo(cx + pts[1][0] * s, cy - pts[1][1] * s); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx + pts[2][0] * s, cy - pts[2][1] * s); ctx.lineTo(cx + pts[3][0] * s, cy - pts[3][1] * s); ctx.stroke()
      ctx.restore()
      for (const [x, y, k, depth] of pts.sort((p, q) => p[3] - q[3])) {
        const r = (k === 'M' ? 11 : 8) * (1 + 0.18 * depth)
        puck(ctx, cx + x * s, cy - y * s, r, k === 'M' ? c.second : c.primary, '', c)
      }
      mathLabel(ctx, axis, cx + 8, cy - R - 14, { color: c.muted, size: 14 })
    }
    panel(w * 0.27, h * 0.52, 'y')
    panel(w * 0.73, h * 0.52, 'z')
    readout(ctx, c, [['φ', phi % (2 * Math.PI), 'rad']])
  },
  presets: [{ id: 'baton', data: { M: [0.4, 'kg'], m: [0.2, 'kg'], a: [0.5, 'm'], b: [0.3, 'm'], w: [4, 'rad/s'] }, asked: ['Iy', 'Iz', 'Ky', 'Kz'] }],
}

// ── Table of shapes with the parallel-axis theorem ──────────────────────────

const SHAPES = [
  { id: 'hoop', dims: ['R'], src: 'Icm = M*R^2', tex: 'I_{CM} = M R^2', size: v => v.R },
  { id: 'hollowCyl', dims: ['R1', 'R2'], src: 'Icm = 1/2*M*R1^2 + 1/2*M*R2^2', tex: 'I_{CM} = \\tfrac12 M\\,(R_1^2 + R_2^2)', size: v => v.R2 },
  { id: 'solidCyl', dims: ['R'], src: 'Icm = 1/2*M*R^2', tex: 'I_{CM} = \\tfrac12 M R^2', size: v => v.R },
  { id: 'plate', dims: ['a', 'b'], src: 'Icm = 1/12*M*a^2 + 1/12*M*b^2', tex: 'I_{CM} = \\tfrac{1}{12} M\\,(a^2 + b^2)', size: v => Math.hypot(v.a, v.b) / 2 },
  { id: 'rod', dims: ['L'], src: 'Icm = 1/12*M*L^2', tex: 'I_{CM} = \\tfrac{1}{12} M L^2', size: v => v.L / 2 },
  { id: 'sphere', dims: ['R'], src: 'Icm = 2/5*M*R^2', tex: 'I_{CM} = \\tfrac25 M R^2', size: v => v.R },
  { id: 'shell', dims: ['R'], src: 'Icm = 2/3*M*R^2', tex: 'I_{CM} = \\tfrac23 M R^2', size: v => v.R },
]

const DIM_VARS = {
  R: V.length('R', 'radius'),
  R1: V.length('R_1', 'innerRadius'),
  R2: V.length('R_2', 'outerRadius'),
  a: V.length('a', 'sideA'),
  b: V.length('b', 'sideB'),
  L: V.length('L', 'length'),
}

const SHAPE_PRESETS = {
  rod: [{ id: 'rodEnd', data: { M: [2, 'kg'], L: [1, 'm'], D: [0.5, 'm'] }, asked: ['Icm', 'I'] }],
  solidCyl: [{ id: 'disc', data: { M: [2, 'kg'], R: [0.3, 'm'], w: [10, 'rad/s'] }, condition: 'cmAxis', asked: ['Icm', 'K'] }],
  hoop: [{ id: 'hoopRim', data: { M: [1.5, 'kg'], R: [0.4, 'm'], D: [0.4, 'm'] }, asked: ['I'] }],
  sphere: [{ id: 'bowling', data: { M: [7, 'kg'], R: [0.11, 'm'], w: [20, 'rad/s'] }, condition: 'cmAxis', asked: ['Icm', 'K'] }],
  plate: [{ id: 'tray', data: { M: [1.2, 'kg'], a: [0.5, 'm'], b: [0.3, 'm'] }, condition: 'cmAxis', asked: ['Icm'] }],
}

function drawShape(ctx, w, h, m, time, c, id) {
  const size = m.size
  const D = Math.max(0, pick(m, 'D', 0))
  const view = new View(w, h, [-(size + D) * 1.15, (size + D) * 1.15, -(size + D) * 1.15, (size + D) * 1.15], 26)
  const ang = m.wDraw * time
  const px = view.X(0)
  const py = view.Y(0)
  const cx = view.X(D * Math.cos(ang))
  const cy = view.Y(D * Math.sin(ang))
  const s = view.s
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-ang)
  ctx.fillStyle = c.soft
  ctx.strokeStyle = c.primary
  ctx.lineWidth = 2
  if (id === 'hoop' || id === 'shell') {
    ctx.lineWidth = id === 'hoop' ? 5 : 3
    ctx.beginPath(); ctx.arc(0, 0, m.R * s, 0, Math.PI * 2); ctx.stroke()
  } else if (id === 'hollowCyl') {
    ctx.beginPath(); ctx.arc(0, 0, m.R2 * s, 0, Math.PI * 2); ctx.arc(0, 0, m.R1 * s, 0, Math.PI * 2, true); ctx.fill('evenodd'); ctx.stroke()
    ctx.beginPath(); ctx.arc(0, 0, m.R1 * s, 0, Math.PI * 2); ctx.stroke()
  } else if (id === 'solidCyl' || id === 'sphere') {
    ctx.beginPath(); ctx.arc(0, 0, m.R * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  } else if (id === 'plate') {
    ctx.beginPath(); ctx.rect(-m.a * s / 2, -m.b * s / 2, m.a * s, m.b * s); ctx.fill(); ctx.stroke()
  } else if (id === 'rod') {
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-m.L * s / 2, 0); ctx.lineTo(m.L * s / 2, 0); ctx.stroke()
  }
  ctx.fillStyle = c.third
  const mark = id === 'rod' ? m.L * s / 2 : id === 'plate' ? m.a * s / 2 : (m.R ?? m.R2) * s
  ctx.beginPath(); ctx.arc(mark * 0.85, 0, 4, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  cmMark(ctx, cx, cy, c, 6, c.text)
  if (D > 0) {
    ctx.save()
    ctx.fillStyle = c.third
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = c.third
    ctx.beginPath(); ctx.arc(px, py, D * s, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
    mathLabel(ctx, 'D', (px + cx) / 2 + 6, (py + cy) / 2 - 8, { color: c.third, size: 13 })
    ctx.save()
    ctx.strokeStyle = c.third
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke()
    ctx.restore()
  }
  arcAngle(ctx, px, py, 26, 0.3, 1.6, c.muted)
  arrow(ctx, px + 26 * Math.cos(1.5), py - 26 * Math.sin(1.5), px + 26 * Math.cos(1.62), py - 26 * Math.sin(1.62), { color: c.muted, width: 1.4, head: 7 })
}

const shapes = SHAPES.map(S => ({
  id: S.id, group: 'shapes',
  vars: {
    M: V.mass('M'),
    ...Object.fromEntries(S.dims.map(d => [d, DIM_VARS[d]])),
    Icm: INERTIA('I_{CM}', 'inertiaCm'),
    D: V.length('D', 'axisDistance', true),
    I: INERTIA('I', 'inertia', true),
    w: OMEGA('\\omega', 'angularVelocity', true),
    K: ENERGY('K_R', 'kRot'),
  },
  order: ['M', ...S.dims, 'Icm', 'D', 'I', 'w', 'K'],
  conds: [{ id: 'cmAxis', lock: { D: 0 } }],
  eqs: [
    eq('h1', S.src, { label: '(I_{CM})', tex: S.tex, note: `shape_${S.id}` }),
    eq('h2', 'I = Icm + M*D^2', { label: '(\\parallel)', tex: 'I = I_{CM} + M D^2', note: 'parallel' }),
    eq('h3', 'K = 1/2*I*w^2', { label: '(K_R)', tex: 'K_R = \\tfrac12 I\\omega^2', note: 'kRot' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantParallel', 'Parallel-axis theorem'),
    tag: 'I = I_{CM} + MD^2',
    eqs: [
      'I = \\int r^2\\,dm',
      S.tex,
      ...(has(v, 'Icm', 'M', 'D') ? [`I = ${num(v.Icm)} + (${num(v.M)})(${num(v.D)})^2 = ${num(v.Icm + v.M * v.D * v.D)}\\,\\text{kg}\\cdot\\text{m}^2`] : []),
    ],
    note: tk('variantParallelNote', ''),
  }),
  motion(v) {
    if (!S.dims.every(d => Number.isFinite(v[d]))) return null
    const size = S.size(v)
    if (!(size > 0)) return null
    const w = pick(v, 'w', 1.5)
    return { ...v, size, wDraw: Math.min(w, 6), duration: Math.min(10, Math.max(2, 2 * Math.PI / Math.min(w, 6))) }
  },
  legend: tk => [
    { color: 'text', label: tk('legendCmAxis', 'axis through the CM') },
    { color: 'third', label: tk('legendAxis', 'parallel axis (at distance D)') },
  ],
  draw: (ctx, w, h, m, time, c) => drawShape(ctx, w, h, m, time, c, S.id),
  presets: SHAPE_PRESETS[S.id] ?? [],
}))

// ── Torque ──────────────────────────────────────────────────────────────────

const torque = {
  id: 'torque', group: 'torque',
  vars: {
    F: V.force('F', 'force'),
    r: V.length('r', 'pivotDistance'),
    phi: V.angle('\\phi', 'forceAngle', 0, 180),
    d: V.length('d', 'leverArm', true),
    tau: V.of('torque', '\\tau', 'torque'),
  },
  order: ['F', 'r', 'phi', 'd', 'tau'],
  eqs: [
    eq('q1', 'd = r*sin(phi)', { label: '(d)', tex: 'd = r\\sin\\phi', note: 'arm' }),
    eq('q2', 'tau = F*d', { label: '(\\tau)', tex: '\\tau = F d = r F\\sin\\phi', note: 'torqueDef' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantTorque', 'Torque: force times lever arm'),
    tag: '\\vec\\tau = \\vec r\\times\\vec F',
    eqs: ['\\tau = r F\\sin\\phi = F d', `\\tau = (${num(v.r)})(${num(v.F)})\\sin(${num(pick(v, 'phi', NaN) / RAD)}^\\circ) = ${num(v.tau)}\\,\\text{N}\\cdot\\text{m}`],
    note: tk('variantTorqueNote', ''),
  }),
  motion: v => (has(v, 'r', 'phi') ? { ...v, duration: 2 } : null),
  legend: tk => [
    { color: 'second', label: tex('\\vec F') + ' ' + tk('legendForce', 'applied force') },
    { color: 'third', label: tk('legendArm', 'lever arm d') },
  ],
  draw(ctx, w, h, m, time, c) {
    const L = Math.min(w * 0.5, h * 0.9)
    const ox = w * 0.22
    const oy = h * 0.62
    const ex = ox + L
    ctx.save()
    ctx.strokeStyle = c.text
    ctx.fillStyle = c.soft
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(ox, oy, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    ctx.strokeStyle = c.muted
    ctx.beginPath(); ctx.moveTo(ox + 14, oy); ctx.lineTo(ex, oy); ctx.stroke()
    ctx.restore()
    cmMark(ctx, ox, oy, c, 4)
    mathLabel(ctx, 'O', ox - 26, oy + 4, { color: c.text })
    const phi = m.phi
    const Fl = 80
    const fx = Math.cos(phi)
    const fy = Math.sin(phi)
    ctx.save()
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = c.muted
    ctx.beginPath(); ctx.moveTo(ex - fx * L * 1.2, oy + fy * L * 1.2); ctx.lineTo(ex + fx * 120, oy - fy * 120); ctx.stroke()
    ctx.restore()
    arrow(ctx, ex, oy, ex + fx * Fl, oy - fy * Fl, { color: c.second, width: 3 })
    mathLabel(ctx, 'F', ex + fx * (Fl + 12), oy - fy * (Fl + 12), { color: c.second })
    arcAngle(ctx, ex, oy, 24, 0, phi, c.muted, 'φ')
    const footX = ex - L * fx * fx
    const footY = oy + L * fx * fy
    ctx.save()
    ctx.strokeStyle = c.third
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(footX, footY); ctx.stroke()
    ctx.restore()
    if (Math.abs(Math.sin(phi)) > 0.05) mathLabel(ctx, 'd', (ox + footX) / 2 - 12, (oy + footY) / 2 - 6, { color: c.third })
    dimLine(ctx, ox, oy + 30, ex, oy + 30, 'r', { color: c.muted })
  },
  presets: [
    { id: 'wrench', data: { F: [50, 'N'], r: [0.25, 'm'], phi: [60, 'deg'] }, asked: ['d', 'tau'] },
    { id: 'bolt', data: { tau: [40, 'N·m'], r: [0.3, 'm'], phi: [90, 'deg'] }, asked: ['F'] },
  ],
}

// ── Wheel with a hanging mass (Στ = Iα) ─────────────────────────────────────

function drawHanging(ctx, w, h, m, time, c) {
  const cx = w * 0.45
  const cy = h * 0.24
  const r = Math.min(w, h) * 0.13
  const smax = Math.max(m.s(m.duration), 1e-9)
  const scale = Math.min(h * 0.45 / smax, 200)
  const s = m.s(time) * scale
  wheel(ctx, cx, cy, r, -s / r, c, c.soft, 6)
  const by = cy + r * 0.6 + 30 + s
  rope(ctx, [[cx + r, cy], [cx + r, by - 14]], c)
  box(ctx, cx + r, by, 34, 28, 0, { fill: c.primary, stroke: c.primary, label: 'm', labelColor: c.bg })
  arrow(ctx, cx + r + 30, by - 10, cx + r + 30, by + 24, { color: c.third, width: 2 })
  mathLabel(ctx, 'a', cx + r + 36, by + 10, { color: c.third })
  readout(ctx, c, [['t', time, 's'], ['s', m.s(time), 'm'], ['v', m.vel(time), 'm/s']], w - 150)
}

const wheelSetup = {
  id: 'wheel', group: 'torque', usesG: true,
  vars: {
    m: V.mass('m', 'hangingMass'),
    R: V.length('R', 'radius'),
    I: INERTIA('I', 'inertia'),
    M: V.mass('M', 'wheelMass', true),
    T: V.force('T', 'tension'),
    a: ACC(),
    al: ALPHA(),
    ...KIN_VARS,
  },
  order: ['m', 'R', 'I', 'M', 'T', 'a', 'al', 'kt', 'kd', 'kv'],
  conds: [{ id: 'disc', eqs: [eq('d1', 'I = 1/2*M*R^2', { label: '(I)', tex: 'I = \\tfrac12 M R^2', note: 'discI' })] }],
  eqs: [
    eq('n1', 'T*R = I*al', { label: '(1)', tex: '\\Sigma\\tau = T R = I\\alpha', note: 'wheelTau' }),
    eq('n2', 'm*g - T = m*a', { label: '(2)', tex: '\\Sigma F_y = m g - T = m a', note: 'wheelF' }),
    eq('n3', 'a = R*al', { label: '(3)', tex: 'a = R\\alpha', note: 'noSlip' }),
    ...KIN_EQS,
  ],
  variant: (v, page, tk) => ({
    title: tk('variantWheel', 'Solving the three equations'),
    tag: 'Στ = Iα',
    eqs: [
      'T = \\frac{m g}{1 + m R^2/I}',
      'a = \\frac{g}{1 + I/(m R^2)}',
      '\\alpha = \\frac{a}{R} = \\frac{g}{R + I/(m R)}',
      `a = ${num(v.a)}\\,\\text{m/s}^2,\\quad T = ${num(v.T)}\\,\\text{N},\\quad \\alpha = ${num(v.al)}\\,\\text{rad/s}^2`,
    ],
    note: tk('variantWheelNote', ''),
  }),
  motion(v) {
    const k = fromRest(v)
    return k ? { ...v, ...k } : null
  },
  plots: (m, page, tk) => kinPlots(m, tk),
  legend: tk => [{ color: 'primary', label: tk('legendHanging', 'hanging body') }, { color: 'third', label: tex('\\vec a') }],
  draw: drawHanging,
  presets: [
    { id: 'wheel', data: { m: [1, 'kg'], R: [0.3, 'm'], M: [2, 'kg'] }, condition: 'disc', asked: ['a', 'T', 'al'] },
    { id: 'measureI', data: { m: [0.5, 'kg'], R: [0.2, 'm'], kd: [1, 'm'], kt: [1.5, 's'] }, asked: ['I'] },
  ],
}

// ── Work, energy and power in rotation ──────────────────────────────────────

const work = {
  id: 'work', group: 'torque',
  vars: {
    I: INERTIA('I', 'inertia'),
    w0: OMEGA('\\omega_i', 'initialAngularVelocity'),
    w: OMEGA('\\omega_f', 'finalAngularVelocity'),
    tau: V.of('torque', '\\tau', 'torque'),
    th: { ...V.of('angle', '\\Delta\\theta', 'angularDisplacement'), unit: 'rev' },
    W: ENERGY('W', 'work', false),
    P: V.of('power', '\\mathcal P', 'power', true),
  },
  order: ['I', 'w0', 'w', 'tau', 'th', 'W', 'P'],
  conds: [{ id: 'fromRest', lock: { w0: 0 } }],
  eqs: [
    eq('w1', 'W = tau*th', { label: '(W)', tex: 'W = \\int_{\\theta_i}^{\\theta_f}\\tau\\,d\\theta = \\tau\\,\\Delta\\theta', note: 'workTau' }),
    eq('w2', 'W = 1/2*I*w^2 - 1/2*I*w0^2', { label: '(K)', tex: '\\Sigma W = \\tfrac12 I\\omega_f^2 - \\tfrac12 I\\omega_i^2', note: 'workEnergy' }),
    eq('w3', 'P = tau*w', { label: '(\\mathcal P)', tex: '\\mathcal P = \\frac{dW}{dt} = \\tau\\omega_f', note: 'power' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantWork', 'Work–kinetic energy theorem in rotation'),
    tag: 'ΣW = ΔK_R',
    eqs: ['\\Sigma\\tau\\,d\\theta = dW = I\\omega\\,d\\omega', `W = ${num(v.W)}\\,\\text{J}`],
    note: tk('variantWorkNote', ''),
  }),
  motion(v) {
    if (!has(v, 'I', 'w0', 'w', 'tau') || Math.abs(v.tau) < 1e-12) return null
    const al = v.tau / v.I
    const T = (v.w - v.w0) / al
    if (!(T > 0)) return null
    const omega = tt => v.w0 + al * tt
    const theta = tt => v.w0 * tt + 0.5 * al * tt * tt
    return { ...v, al, duration: T, omega, theta, Wt: tt => v.tau * theta(tt), Kt: tt => 0.5 * v.I * omega(tt) ** 2 - 0.5 * v.I * v.w0 ** 2 }
  },
  plots: (m, page, tk) => [
    { id: 'w', title: tk('plotW', 'Angular velocity \\(\\omega(t)\\)'), note: tk('plotWNote', ''), cfg: { xLabel: 't (s)', yLabel: 'ω (rad/s)', yUnit: 'rad/s', series: [{ fn: m.omega, color: 'primary' }] } },
    { id: 'W', title: tk('plotWork', 'Work and change of kinetic energy'), note: tk('plotWorkNote', ''), cfg: { xLabel: 't (s)', yLabel: 'J', yUnit: 'J', series: [{ fn: m.Wt, color: 'second' }, { fn: m.Kt, color: 'third', dash: [6, 4] }] } },
  ],
  legend: tk => [{ color: 'second', label: tex('W = \\tau\\,\\Delta\\theta') }, { color: 'third', label: tex('\\Delta K_R') }],
  draw(ctx, w, h, m, time, c) {
    const r = Math.min(w, h) * 0.3
    wheel(ctx, w / 2, h / 2, r, m.theta(time), c, c.soft, 6)
    const s = Math.sign(m.tau)
    arcAngle(ctx, w / 2, h / 2, r + 16, s > 0 ? 0.2 : 1.4, s > 0 ? 1.4 : 0.2, c.second, 'τ')
    readout(ctx, c, [['t', time, 's'], ['ω', m.omega(time), 'rad/s'], ['W', m.Wt(time), 'J']])
  },
  presets: [
    { id: 'flywheel', data: { I: [2, 'kg·m²'], tau: [10, 'N·m'], th: [5, 'rev'] }, condition: 'fromRest', asked: ['W', 'w', 'P'] },
    { id: 'grinder', data: { I: [0.05, 'kg·m²'], w0: [3000, 'rpm'], w: [0, 'rad/s'], th: [40, 'rev'] }, asked: ['W', 'tau'] },
  ],
}

// ── Atwood machine with a massive pulley (energy) ───────────────────────────

const atwood = {
  id: 'atwood', group: 'energy', usesG: true,
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    R: V.length('R', 'radius'),
    I: INERTIA('I', 'inertia'),
    Mp: V.mass('M', 'pulleyMass', true),
    h: V.length('h', 'height'),
    v: V.speed('v_f', 'finalVelocity'),
    w: OMEGA('\\omega_f', 'finalAngularVelocity'),
    a: ACC('a', 'acceleration', true),
  },
  order: ['m1', 'm2', 'R', 'I', 'Mp', 'h', 'v', 'w', 'a'],
  conds: [{ id: 'disc', eqs: [eq('d1', 'I = 1/2*Mp*R^2', { label: '(I)', tex: 'I = \\tfrac12 M R^2', note: 'discI' })] }],
  eqs: [
    eq('e1', '1/2*m1*v^2 + 1/2*m2*v^2 + 1/2*I*w^2 = m2*g*h - m1*g*h', { label: '(E)', tex: '\\tfrac12 m_1 v_f^2 + \\tfrac12 m_2 v_f^2 + \\tfrac12 I\\omega_f^2 = m_2 g h - m_1 g h', note: 'atwoodE' }),
    eq('e2', 'v = w*R', { label: '(v)', tex: 'v_f = \\omega_f R', note: 'noSlip' }),
    eq('e3', '1/2*m1*v^2 + 1/2*m2*v^2 + 1/2*I*v^2/R^2 = m2*g*h - m1*g*h', { label: "(E')", tex: '\\tfrac12\\left(m_1 + m_2 + \\frac{I}{R^2}\\right) v_f^2 = m_2 g h - m_1 g h', note: 'substituteW' }),
    eq('e4', 'm2*g - m1*g = m1*a + m2*a + I*a/R^2', { label: '(a)', tex: 'a = \\frac{(m_2 - m_1)\\,g}{m_1 + m_2 + I/R^2}', note: 'atwoodA' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantAtwood', 'Conservation of mechanical energy'),
    tag: 'K_f + U_f = K_i + U_i',
    eqs: [
      'v_f = \\left[\\frac{2\\,(m_2 - m_1)\\,g h}{m_1 + m_2 + I/R^2}\\right]^{1/2}',
      '\\omega_f = \\frac{v_f}{R}',
      `v_f = ${num(v.v)}\\,\\text{m/s},\\qquad \\omega_f = ${num(v.w)}\\,\\text{rad/s}`,
    ],
    note: tk('variantAtwoodNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'm1', 'm2', 'R', 'I', 'h', 'v') || !(v.v > 0) || !(v.h > 0)) return null
    const a = v.v * v.v / (2 * v.h)
    const T = 2 * v.h / v.v
    const s = tt => 0.5 * a * tt * tt
    const vel = tt => a * tt
    const g = page.g
    return {
      ...v, a, duration: T, s, vel,
      Kt: tt => 0.5 * (v.m1 + v.m2) * vel(tt) ** 2,
      Kr: tt => 0.5 * v.I * (vel(tt) / v.R) ** 2,
      dU: tt => (v.m2 - v.m1) * g * s(tt),
    }
  },
  plots: (m, page, tk) => [
    { id: 'E', title: tk('plotAtwoodE', 'Where the energy goes'), note: tk('plotAtwoodENote', ''), cfg: { xLabel: 't (s)', yLabel: 'E (J)', yUnit: 'J', series: [{ fn: m.dU, color: 'third', dash: [6, 4] }, { fn: m.Kt, color: 'primary' }, { fn: m.Kr, color: 'second' }] } },
    { id: 'v', title: tk('plotV', 'Speed \\(v(t)\\)'), note: tk('plotVNote', ''), cfg: { xLabel: 't (s)', yLabel: 'v (m/s)', yUnit: 'm/s', series: [{ fn: m.vel, color: 'primary' }] } },
  ],
  events: (m, page, tk) => [{
    title: tk('evDescent', 'Cylinder 2 has descended h'), t: m.duration,
    lines: [
      `\\tfrac12 (m_1 + m_2) v_f^2 = ${num(m.Kt(m.duration))}\\,\\text{J}`,
      `\\tfrac12 I\\omega_f^2 = ${num(m.Kr(m.duration))}\\,\\text{J}`,
      `(m_2 - m_1)\\,g h = ${num(m.dU(m.duration))}\\,\\text{J}`,
    ],
  }],
  legend: tk => [
    { color: 'primary', label: tk('legendKt', 'translational K of the cylinders') },
    { color: 'second', label: tk('legendKr', 'rotational K of the pulley') },
    { color: 'third', label: tk('legendDU', 'potential energy released') },
  ],
  draw(ctx, w, h, m, time, c) {
    const cx = w / 2
    const cy = h * 0.16
    const r = Math.min(w, h) * 0.1
    const scale = Math.min(h * 0.32 / m.h, 300)
    const s = m.s(time) * scale
    wheel(ctx, cx, cy, r, -s / r, c, c.soft, 6)
    const y1 = h * 0.7 - s
    const y2 = h * 0.7 - m.h * scale + s
    rope(ctx, [[cx - r, cy], [cx - r, y1 - 16]], c)
    rope(ctx, [[cx + r, cy], [cx + r, y2 - 16]], c)
    box(ctx, cx - r, y1, 30, 32, 0, { fill: c.soft, stroke: c.primary, label: 'm_1' })
    box(ctx, cx + r, y2, 30, 32, 0, { fill: c.primary, stroke: c.primary, label: 'm_2', labelColor: c.bg })
    dimLine(ctx, cx + r + 36, h * 0.7 - m.h * scale, cx + r + 36, h * 0.7, 'h', { color: c.muted })
    readout(ctx, c, [['t', time, 's'], ['v', m.vel(time), 'm/s'], ['ω', m.vel(time) / m.R, 'rad/s']])
  },
  presets: [{ id: 'atwoodI', data: { m1: [1.5, 'kg'], m2: [2, 'kg'], R: [0.1, 'm'], Mp: [1, 'kg'], h: [1, 'm'] }, condition: 'disc', asked: ['v', 'w', 'a'] }],
}

// ── Rolling down an incline ─────────────────────────────────────────────────

const RACE = [['slide', 0], ['sphere', 2 / 5], ['solid', 1 / 2], ['shell', 2 / 3], ['hoop', 1]]

const rolling = {
  id: 'rolling', group: 'rolling', usesG: true,
  vars: {
    k: V.of('none', '\\beta', 'shapeFactor', false, [0, 2]),
    th: V.angle('\\theta', 'inclineAngle', 0, 90),
    x: V.length('x', 'distanceAlong'),
    h: V.length('h', 'height'),
    v: V.speed('v_{CM}', 'vcm'),
    acm: ACC('a_{CM}', 'acm'),
    t: V.time('t', 'time', true),
    R: V.length('R', 'radius', true),
    w: OMEGA('\\omega', 'angularVelocity', true),
  },
  order: ['k', 'th', 'x', 'h', 'v', 'acm', 't', 'R', 'w'],
  conds: [
    { id: 'sphere', lock: { k: 0.4 } },
    { id: 'solid', lock: { k: 0.5 } },
    { id: 'shell', lock: { k: 2 / 3 } },
    { id: 'hoop', lock: { k: 1 } },
  ],
  eqs: [
    eq('l1', 'h = x*sin(th)', { label: '(h)', note: 'heightIncline' }),
    eq('l2', 'v^2 + k*v^2 = 2*g*h', { label: '(E)', tex: '(1 + \\beta)\\,v_{CM}^2 = 2 g h', note: 'rollEnergy' }),
    eq('l3', 'v^2 = 2*acm*x', { label: '(K)', tex: 'v_{CM}^2 = 2\\,a_{CM}\\,x', note: 'kinRoll' }),
    eq('l4', 'acm + k*acm = g*sin(th)', { label: '(a)', tex: 'a_{CM} = \\frac{g\\sin\\theta}{1 + \\beta}', note: 'rollAcc' }),
    eq('l5', 'x = 1/2*acm*t^2', { label: '(t)', note: 'kinFromRest' }),
    eq('l6', 'v = R*w', { label: '(\\omega)', tex: 'v_{CM} = R\\omega', note: 'rollCond' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantRolling', 'Translation of the CM plus rotation about it'),
    tag: 'β = I_CM / MR²',
    eqs: [
      'K = \\tfrac12 I_{CM}\\,\\omega^2 + \\tfrac12 M v_{CM}^2 = \\tfrac12\\left(\\frac{I_{CM}}{R^2} + M\\right) v_{CM}^2',
      'v_{CM} = \\left[\\frac{2 g h}{1 + I_{CM}/(M R^2)}\\right]^{1/2}',
      `\\beta = ${num(v.k)}:\\quad v_{CM} = ${num(v.v)}\\,\\text{m/s},\\quad a_{CM} = ${num(v.acm)}\\,\\text{m/s}^2`,
    ],
    note: tk('variantRollingNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'k', 'th', 'x', 'acm') || !(v.acm > 0) || !(v.x > 0)) return null
    const T = Math.sqrt(2 * v.x / v.acm)
    const g = page.g
    const s = tt => 0.5 * v.acm * tt * tt
    const vel = tt => v.acm * tt
    return {
      ...v, duration: T, s, vel,
      Kt: tt => 0.5 * vel(tt) ** 2,
      Kr: tt => 0.5 * v.k * vel(tt) ** 2,
      U: tt => g * (v.x - s(tt)) * Math.sin(v.th),
    }
  },
  plots: (m, page, tk) => [
    { id: 'E', title: tk('plotRollE', 'Energy per unit mass'), note: tk('plotRollENote', ''), cfg: { xLabel: 't (s)', yLabel: 'J/kg', yUnit: 'J/kg', series: [{ fn: m.U, color: 'third' }, { fn: m.Kt, color: 'primary' }, { fn: m.Kr, color: 'second' }] } },
    { id: 'v', title: tk('plotVcm', 'Speed of the centre of mass'), note: tk('plotVcmNote', ''), cfg: { xLabel: 't (s)', yLabel: 'v (m/s)', yUnit: 'm/s', series: [{ fn: m.vel, color: 'primary' }] } },
  ],
  events(m, page, tk) {
    const g = page.g
    const lines = RACE.map(([id, k]) => {
      const a = g * Math.sin(m.th) / (1 + k)
      return `\\text{${tk(`race.${id}`, id)}}\\;(\\beta = ${num(k)}):\\quad t = \\sqrt{\\frac{2x\\,(1 + \\beta)}{g\\sin\\theta}} = ${num(Math.sqrt(2 * m.x / a))}\\,\\text{s}`
    })
    return [
      { title: tk('evBottom', 'It reaches the bottom'), t: m.duration, lines: [`v_{CM} = ${num(m.vel(m.duration))}\\,\\text{m/s}`, `\\frac{K_R}{K} = \\frac{\\beta}{1 + \\beta} = ${num(m.k / (1 + m.k))}`] },
      { title: tk('evRace', 'A race on the same incline'), cond: tk('evRaceCond', ''), lines },
    ]
  },
  legend: tk => [
    { color: 'third', label: tk('legendU', 'potential energy') },
    { color: 'primary', label: tk('legendKt', 'translational kinetic energy') },
    { color: 'second', label: tk('legendKr', 'rotational kinetic energy') },
  ],
  draw(ctx, w, h, m, time, c) {
    const th = m.th
    const x0 = w * 0.1
    const yb = h * 0.85
    const len = Math.min((w * 0.8) / Math.cos(th), (h * 0.7) / Math.max(Math.sin(th), 0.05))
    const xt = x0
    const yt = yb - len * Math.sin(th)
    const xe = x0 + len * Math.cos(th)
    ctx.save()
    ctx.fillStyle = c.grid
    ctx.strokeStyle = c.muted
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(xt, yb); ctx.lineTo(xt, yt); ctx.lineTo(xe, yb); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.restore()
    arcAngle(ctx, xe, yb, 30, Math.PI - th, Math.PI, c.muted, 'θ')
    const r = 16
    const u = m.s(time) / m.x
    const px = xt + u * len * Math.cos(th)
    const py = yt + u * len * Math.sin(th)
    const nx = Math.sin(th)
    const ny = -Math.cos(th)
    const cx = px + nx * r
    const cy = py + ny * r
    const rot = -(u * len) / r
    if (m.k >= 0.99) {
      ctx.save(); ctx.strokeStyle = c.primary; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
      wheel(ctx, cx, cy, 3, rot, c, c.primary, 1)
      ctx.save(); ctx.strokeStyle = c.primary; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + (r - 2) * Math.cos(rot), cy - (r - 2) * Math.sin(rot)); ctx.stroke(); ctx.restore()
    } else wheel(ctx, cx, cy, r, rot, c, c.primary, 3)
    polarArrow(ctx, cx, cy, -th, 18 + 50 * m.vel(time) / Math.max(m.vel(m.duration), 1e-9), c.third, 'v_{CM}', 2)
    readout(ctx, c, [['t', time, 's'], ['v_{CM}', m.vel(time), 'm/s']], w - 160)
  },
  presets: [
    { id: 'sphereIncline', data: { th: [30, 'deg'], x: [2, 'm'] }, condition: 'sphere', asked: ['v', 'acm', 't'] },
    { id: 'hoopRamp', data: { th: [20, 'deg'], h: [0.5, 'm'] }, condition: 'hoop', asked: ['v', 'acm'] },
    { id: 'cylinderRamp', data: { th: [25, 'deg'], x: [3, 'm'], R: [5, 'cm'] }, condition: 'solid', asked: ['v', 'w', 't'] },
  ],
}

// ── Exercises: pulleys with inertia ─────────────────────────────────────────

function drawWedgePulley(ctx, w, h, m, time, c) {
  const th = m.th
  const xc = w * 0.55
  const y0 = h * 0.34
  const xl = w * 0.06
  const len = Math.min((h * 0.88 - y0) / Math.max(Math.sin(th), 0.1), w * 0.42 / Math.max(Math.cos(th), 0.1))
  const xe = xc + len * Math.cos(th)
  const ye = y0 + len * Math.sin(th)
  ctx.save()
  ctx.fillStyle = c.grid
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(xl, ye); ctx.lineTo(xl, y0); ctx.lineTo(xc, y0); ctx.lineTo(xe, ye); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()
  const pr = 12
  const smax = Math.max(m.s(m.duration), 1e-9)
  const scale = Math.min((xc - xl) * 0.35 / smax, len * 0.35 / smax)
  const s = m.s(time) * scale
  const d1 = (xc - xl) * 0.6 - s
  const d2 = len * 0.3 + s
  const b1x = xc - d1
  const b2x = xc + d2 * Math.cos(th)
  const b2y = y0 + d2 * Math.sin(th)
  const nx = Math.sin(th)
  const ny = -Math.cos(th)
  rope(ctx, [[b1x + 14, y0 - 12], [xc - 2, y0 - 12]], c)
  rope(ctx, [[xc + pr * nx * 0.2, y0 - 12], [b2x + nx * 12, b2y + ny * 12]], c)
  wheel(ctx, xc, y0 - pr + 2, pr, -s / pr, c, c.soft, 4)
  box(ctx, b1x, y0 - 12, 28, 24, 0, { fill: c.soft, stroke: c.primary, label: 'm_1' })
  box(ctx, b2x + nx * 13, b2y + ny * 13, 30, 26, -th, { fill: c.primary, stroke: c.primary, label: 'm_2', labelColor: c.bg })
  arcAngle(ctx, xe, ye, 26, Math.PI - th, Math.PI, c.muted, 'θ')
  readout(ctx, c, [['t', time, 's'], ['s', m.s(time), 'm'], ['v', m.vel(time), 'm/s']], w - 150)
}

function drawInclinePulley(ctx, w, h, m, time, c) {
  const th = m.th
  const x0 = w * 0.08
  const yb = h * 0.88
  const len = Math.min((w * 0.55) / Math.cos(th), (h * 0.7) / Math.max(Math.sin(th), 0.1))
  const xc = x0 + len * Math.cos(th)
  const yc = yb - len * Math.sin(th)
  ctx.save()
  ctx.fillStyle = c.grid
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(xc, yc); ctx.lineTo(xc, yb); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()
  arcAngle(ctx, x0, yb, 30, 0, th, c.muted, 'θ')
  const pr = 14
  const smax = Math.max(m.s(m.duration), 1e-9)
  const scale = Math.min(len * 0.35 / smax, (yb - yc) * 0.4 / smax)
  const s = m.s(time) * scale
  const d1 = len * 0.6 - s
  const nx = -Math.sin(th)
  const ny = -Math.cos(th)
  const b1x = xc - d1 * Math.cos(th)
  const b1y = yc + d1 * Math.sin(th)
  const pcx = xc
  const pcy = yc - pr
  wheel(ctx, pcx, pcy, pr, -s / pr, c, c.soft, 4)
  rope(ctx, [[b1x - nx * 0 + nx * 12, b1y + ny * 12], [pcx - pr * Math.sin(th), pcy - pr * Math.cos(th)]], c)
  const y2 = yc + 30 + s
  rope(ctx, [[pcx + pr, pcy], [pcx + pr, y2 - 14]], c)
  box(ctx, b1x + nx * 13, b1y + ny * 13, 30, 24, th, { fill: c.soft, stroke: c.primary, label: 'm_1' })
  box(ctx, pcx + pr, y2, 28, 28, 0, { fill: c.primary, stroke: c.primary, label: 'm_2', labelColor: c.bg })
  readout(ctx, c, [['t', time, 's'], ['s', m.s(time), 'm'], ['v', m.vel(time), 'm/s']], w - 150)
}

const wedgePulley = {
  id: 'wedgePulley', group: 'exercises', usesG: true,
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    th: V.angle('\\theta', 'inclineAngle', 0, 90),
    mu: V.of('none', '\\mu_k', 'muK', false, [0, Infinity]),
    R: V.length('R', 'radius'),
    Mp: V.mass('M', 'pulleyMass', true),
    I: INERTIA('I', 'inertia'),
    T1: V.force('T_1', 'tension1'),
    T2: V.force('T_2', 'tension2'),
    a: ACC(),
    al: ALPHA(),
  },
  order: ['m1', 'm2', 'th', 'mu', 'R', 'Mp', 'I', 'T1', 'T2', 'a', 'al'],
  conds: [{ id: 'disc', eqs: [eq('d1', 'I = 1/2*Mp*R^2', { label: '(I)', tex: 'I = \\tfrac12 M R^2', note: 'discI' })] }],
  eqs: [
    eq('p1', 'T1 - mu*m1*g = m1*a', { label: '(1)', tex: 'T_1 - \\mu_k m_1 g = m_1 a', note: 'ex1Block1' }),
    eq('p2', 'm2*g*sin(th) - T2 - mu*m2*g*cos(th) = m2*a', { label: '(2)', tex: 'm_2 g\\sin\\theta - T_2 - \\mu_k m_2 g\\cos\\theta = m_2 a', note: 'ex1Block2' }),
    eq('p3', 'T2*R - T1*R = I*al', { label: '(3)', tex: '(T_2 - T_1)\\,R = I\\alpha', note: 'pulleyTau' }),
    eq('p4', 'a = R*al', { label: '(4)', tex: 'a = R\\alpha', note: 'noSlip' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantPulley', 'A pulley with inertia: different tensions'),
    tag: 'T_1 ≠ T_2',
    eqs: [
      'a = \\frac{m_2 g\\sin\\theta - \\mu_k (m_1 + m_2\\cos\\theta)\\,g}{m_1 + m_2 + I/R^2}',
      `a = ${num(v.a)}\\,\\text{m/s}^2,\\quad T_1 = ${num(v.T1)}\\,\\text{N},\\quad T_2 = ${num(v.T2)}\\,\\text{N}`,
    ],
    note: tk('variantPulleyNote', ''),
  }),
  motion(v) {
    if (!has(v, 'a', 'th') || !(v.a > 0)) return null
    return { ...v, ...fromRest(v, 2) }
  },
  plots: (m, page, tk) => kinPlots(m, tk),
  legend: tk => [{ color: 'primary', label: tk('legendBlocks', 'blocks') }],
  draw: drawWedgePulley,
  presets: [{ id: 'ex1', data: { m1: [2, 'kg'], m2: [6, 'kg'], th: [30, 'deg'], mu: [0.36, ''], R: [0.25, 'm'], Mp: [10, 'kg'] }, condition: 'disc', asked: ['a', 'T1', 'T2'] }],
}

const inclinePulley = {
  id: 'inclinePulley', group: 'exercises', usesG: true,
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    th: V.angle('\\theta', 'inclineAngle', 0, 90),
    R: V.length('R', 'radius'),
    I: INERTIA('I', 'inertia'),
    T1: V.force('T_1', 'tension1'),
    T2: V.force('T_2', 'tension2'),
    a: ACC(),
    al: ALPHA(),
  },
  order: ['m1', 'm2', 'th', 'R', 'I', 'T1', 'T2', 'a', 'al'],
  eqs: [
    eq('u1', 'T1 - m1*g*sin(th) = m1*a', { label: '(1)', tex: 'T_1 - m_1 g\\sin\\theta = m_1 a', note: 'ex2Block1' }),
    eq('u2', 'm2*g - T2 = m2*a', { label: '(2)', tex: 'm_2 g - T_2 = m_2 a', note: 'ex2Block2' }),
    eq('u3', 'T2*R - T1*R = I*al', { label: '(3)', tex: '(T_2 - T_1)\\,R = I\\alpha', note: 'pulleyTau' }),
    eq('u4', 'a = R*al', { label: '(4)', tex: 'a = R\\alpha', note: 'noSlip' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantPulley', 'A pulley with inertia: different tensions'),
    tag: 'T_1 ≠ T_2',
    eqs: [
      'I = \\frac{(T_2 - T_1)\\,R^2}{a}',
      `T_1 = ${num(v.T1)}\\,\\text{N},\\quad T_2 = ${num(v.T2)}\\,\\text{N},\\quad I = ${num(v.I)}\\,\\text{kg}\\cdot\\text{m}^2`,
    ],
    note: tk('variantPulleyNote', ''),
  }),
  motion(v) {
    if (!has(v, 'a', 'th') || !(v.a > 0)) return null
    return { ...v, ...fromRest(v, 2) }
  },
  plots: (m, page, tk) => kinPlots(m, tk),
  legend: tk => [{ color: 'primary', label: tk('legendBlocks', 'blocks') }],
  draw: drawInclinePulley,
  presets: [{ id: 'ex2', data: { m1: [15, 'kg'], m2: [20, 'kg'], th: [37, 'deg'], R: [0.25, 'm'], a: [2, 'm/s2'] }, asked: ['T1', 'T2', 'I'] }],
}

const topic = makeSetupTopic({
  key: 'rotation',
  setups: [spheres, ...shapes, torque, wheelSetup, work, atwood, rolling, wedgePulley, inclinePulley],
})

export default {
  main() {
    new TopicPage(topic).main()
  },
}

