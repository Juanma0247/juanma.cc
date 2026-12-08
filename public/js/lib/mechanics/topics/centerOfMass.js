// Centre of mass: the mass-weighted average position of a system, for a few
// particles and for continuous bodies (a uniform rod, a rod whose density grows
// linearly, a triangular plate), and the motion of the centre of mass of a
// system whose parts fly apart (the exploding rocket).

import { fmt } from '../core.js'
import { eq } from '../algebra.js'
import { TopicPage } from '../topicPage.js'
import { makeSetupTopic, V, num, has } from '../setups.js'
import { View, mathLabel, readout, trail, dimLine } from '../draw.js'
import { puck, cmMark, polarArrow, radiusFor } from '../bodies.js'

const RAD = Math.PI / 180
const KGMS = '\\text{kg}\\cdot\\text{m/s}'

function niceStep(span) {
  const raw = span / 6
  const mag = 10 ** Math.floor(Math.log10(raw))
  const n = raw / mag
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag
}

function grid(ctx, view, box, c) {
  const [x0, x1, y0, y1] = box
  const step = niceStep(Math.max(x1 - x0, y1 - y0))
  ctx.save()
  ctx.strokeStyle = c.grid
  ctx.lineWidth = 1
  for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-9; x += step) { ctx.beginPath(); ctx.moveTo(view.X(x), view.Y(y0)); ctx.lineTo(view.X(x), view.Y(y1)); ctx.stroke() }
  for (let y = Math.ceil(y0 / step) * step; y <= y1 + 1e-9; y += step) { ctx.beginPath(); ctx.moveTo(view.X(x0), view.Y(y)); ctx.lineTo(view.X(x1), view.Y(y)); ctx.stroke() }
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.3
  if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(view.X(0), view.Y(y0)); ctx.lineTo(view.X(0), view.Y(y1)); ctx.stroke() }
  if (y0 <= 0 && y1 >= 0) { ctx.beginPath(); ctx.moveTo(view.X(x0), view.Y(0)); ctx.lineTo(view.X(x1), view.Y(0)); ctx.stroke() }
  ctx.fillStyle = c.muted
  ctx.font = '10px ProductSans, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const yl = y0 <= 0 && y1 >= 0 ? 0 : y0
  for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-9; x += step) ctx.fillText(fmt(x, 3), view.X(x), view.Y(yl) + 4)
  ctx.restore()
}

function boxAround(xs, ys, padFrac = 0.18) {
  let x0 = Math.min(...xs)
  let x1 = Math.max(...xs)
  let y0 = Math.min(...ys)
  let y1 = Math.max(...ys)
  const span = Math.max(x1 - x0, y1 - y0, 1e-9)
  x0 -= span * padFrac; x1 += span * padFrac; y0 -= span * padFrac; y1 += span * padFrac
  return [x0, x1, y0, y1]
}

const STATIC = v => ({ ...v, duration: 2, static: true })

// ── Particles ───────────────────────────────────────────────────────────────

function drawParticles(ctx, w, h, m, time, c, list) {
  const xs = [...list.map(p => p.x), m.xc, 0]
  const ys = [...list.map(p => p.y), m.yc ?? 0, 0]
  const bx = boxAround(xs, ys)
  const view = new View(w, h, bx, { l: 22, r: 22, t: 30, b: 30 })
  grid(ctx, view, bx, c)
  const mMax = Math.max(...list.map(p => p.m))
  const colors = [c.primary, c.second, c.fourth]
  list.forEach((p, i) => {
    const r = radiusFor(p.m, mMax, 9, 22)
    puck(ctx, view.X(p.x), view.Y(p.y), r, colors[i], `m_${i + 1}`, c)
  })
  const cx = view.X(m.xc)
  const cy = view.Y(m.yc ?? 0)
  const pulse = 1 + 0.08 * Math.sin(time * Math.PI * 2 / 2)
  const len = Math.hypot(cx - view.X(0), cy - view.Y(0))
  if (len > 14) polarArrow(ctx, view.X(0), view.Y(0), Math.atan2(view.Y(0) - cy, cx - view.X(0)), len - 8, c.third, '', 2)
  cmMark(ctx, cx, cy, c, 8 * pulse, c.third)
  mathLabel(ctx, 'CM', cx + 12, cy - 12, { color: c.third, size: 13 })
}

const two = {
  id: 'two', group: 'particles',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    x1: V.coord('x_1', 'position1'),
    m2: V.mass('m_2', 'mass2'),
    x2: V.coord('x_2', 'position2'),
    M: V.mass('M', 'totalMass', true),
    xc: V.coord('x_{CM}', 'xcm'),
  },
  order: ['m1', 'x1', 'm2', 'x2', 'M', 'xc'],
  eqs: [
    eq('a1', 'M = m1 + m2', { label: '(M)', note: 'totalMass' }),
    eq('a2', 'M*xc = m1*x1 + m2*x2', { label: '(x_{CM})', tex: 'x_{CM} = \\frac{m_1 x_1 + m_2 x_2}{m_1 + m_2}', note: 'cmDef' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantAverage', 'A weighted average of the positions'),
    tag: 'x_{CM}',
    eqs: [`x_{CM} = \\frac{(${num(v.m1)})(${num(v.x1)}) + (${num(v.m2)})(${num(v.x2)})}{${num(v.m1)} + ${num(v.m2)}} = ${num(v.xc)}\\,\\text{m}`],
    note: tk('variantAverageNote', ''),
  }),
  motion: v => (has(v, 'm1', 'x1', 'm2', 'x2', 'xc') ? STATIC(v) : null),
  events: (m, page, tk) => [{
    title: tk('evRatio', 'Distances to the centre of mass'),
    lines: [`\\frac{|x_1 - x_{CM}|}{|x_2 - x_{CM}|} = ${num(Math.abs(m.x1 - m.xc) / Math.abs(m.x2 - m.xc))} = \\frac{m_2}{m_1} = ${num(m.m2 / m.m1)}`],
    cond: tk('evRatioCond', ''),
  }],
  legend: tk => [{ color: 'third', label: tk('legendCm', 'centre of mass') }],
  draw: (ctx, w, h, m, time, c) => drawParticles(ctx, w, h, m, time, c, [{ m: m.m1, x: m.x1, y: 0 }, { m: m.m2, x: m.x2, y: 0 }]),
  presets: [
    { id: 'earthMoon', data: { m1: [5.97e24, 'kg'], x1: [0, 'm'], m2: [7.35e22, 'kg'], x2: [3.84e8, 'm'] }, asked: ['xc'] },
    { id: 'seesaw', data: { m1: [30, 'kg'], x1: [-1.5, 'm'], m2: [40, 'kg'], xc: [0, 'm'] }, asked: ['x2'] },
  ],
}

const three = {
  id: 'three', group: 'particles',
  vars: {
    m1: V.mass('m_1', 'mass1'), x1: V.coord('x_1', 'x1'), y1: V.coord('y_1', 'y1'),
    m2: V.mass('m_2', 'mass2'), x2: V.coord('x_2', 'x2'), y2: V.coord('y_2', 'y2'),
    m3: V.mass('m_3', 'mass3'), x3: V.coord('x_3', 'x3'), y3: V.coord('y_3', 'y3'),
    M: V.mass('M', 'totalMass', true),
    xc: V.coord('x_{CM}', 'xcm'),
    yc: V.coord('y_{CM}', 'ycm'),
  },
  order: ['m1', 'x1', 'y1', 'm2', 'x2', 'y2', 'm3', 'x3', 'y3', 'M', 'xc', 'yc'],
  eqs: [
    eq('b1', 'M = m1 + m2 + m3', { label: '(M)', note: 'totalMass' }),
    eq('b2', 'M*xc = m1*x1 + m2*x2 + m3*x3', { label: '(x)', tex: 'x_{CM} = \\frac{1}{M}\\sum_i m_i x_i', note: 'cmDef' }),
    eq('b3', 'M*yc = m1*y1 + m2*y2 + m3*y3', { label: '(y)', tex: 'y_{CM} = \\frac{1}{M}\\sum_i m_i y_i', note: 'cmDef' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantVector', 'The position vector of the centre of mass'),
    tag: '\\vec r_{CM}',
    eqs: [
      '\\vec r_{CM} = \\frac{1}{M}\\sum_i m_i\\,\\vec r_i',
      `\\vec r_{CM} = (${num(v.xc)}\\,\\hat\\imath + ${num(v.yc)}\\,\\hat\\jmath)\\,\\text{m}`,
    ],
    note: tk('variantVectorNote', ''),
  }),
  motion: v => (has(v, 'm1', 'x1', 'y1', 'm2', 'x2', 'y2', 'm3', 'x3', 'y3', 'xc', 'yc') ? STATIC(v) : null),
  legend: tk => [{ color: 'third', label: tk('legendCm', 'centre of mass') }],
  draw: (ctx, w, h, m, time, c) => drawParticles(ctx, w, h, m, time, c, [{ m: m.m1, x: m.x1, y: m.y1 }, { m: m.m2, x: m.x2, y: m.y2 }, { m: m.m3, x: m.x3, y: m.y3 }]),
  presets: [
    { id: 'three', data: { m1: [1, 'kg'], x1: [1, 'm'], y1: [0, 'm'], m2: [2, 'kg'], x2: [2, 'm'], y2: [0, 'm'], m3: [3, 'kg'], x3: [0, 'm'], y3: [2, 'm'] }, asked: ['xc', 'yc'] },
    { id: 'place', data: { m1: [1, 'kg'], x1: [0, 'm'], y1: [0, 'm'], m2: [1, 'kg'], x2: [2, 'm'], y2: [0, 'm'], m3: [2, 'kg'], xc: [1, 'm'], yc: [1, 'm'] }, asked: ['x3', 'y3'] },
  ],
}

// ── Continuous bodies ───────────────────────────────────────────────────────

function drawRod(ctx, w, h, m, time, c, lambda) {
  const L = m.L
  const view = new View(w, h, [-0.08 * L, 1.08 * L, -0.45 * L, 0.35 * L], { l: 24, r: 24, t: 40, b: 30 })
  const y = view.Y(0)
  const thick = Math.max(12, 0.06 * L * view.s)
  const N = 60
  for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * L
    ctx.save()
    ctx.fillStyle = c.primary
    ctx.globalAlpha = 0.18 + 0.72 * lambda(x / L)
    ctx.fillRect(view.X(i / N * L), y - thick / 2, view.X(L / N) - view.X(0) + 0.5, thick)
    ctx.restore()
  }
  ctx.save()
  ctx.strokeStyle = c.primary
  ctx.lineWidth = 1.4
  ctx.strokeRect(view.X(0), y - thick / 2, view.X(L) - view.X(0), thick)
  ctx.restore()
  const u = (time / m.duration) % 1
  const sx = u * L
  ctx.save()
  ctx.fillStyle = c.third
  ctx.fillRect(view.X(sx) - 3, y - thick / 2 - 3, 6, thick + 6)
  ctx.restore()
  mathLabel(ctx, 'dm', view.X(sx), y - thick / 2 - 14, { color: c.third, size: 13, align: 'center' })
  const cx = view.X(m.xc)
  ctx.save()
  ctx.fillStyle = c.muted
  ctx.beginPath(); ctx.moveTo(cx, y + thick / 2); ctx.lineTo(cx - 12, y + thick / 2 + 20); ctx.lineTo(cx + 12, y + thick / 2 + 20); ctx.closePath(); ctx.fill()
  ctx.restore()
  cmMark(ctx, cx, y, c, 7, c.third)
  dimLine(ctx, view.X(0), y + thick / 2 + 36, cx, y + thick / 2 + 36, 'x_{CM}', { color: c.muted })
  dimLine(ctx, view.X(0), y - thick / 2 - 34, view.X(L), y - thick / 2 - 34, 'L', { color: c.muted, side: -1 })
}

const rodUniform = {
  id: 'rodUniform', group: 'continuous',
  vars: {
    L: V.length('L', 'length'),
    M: V.mass('M', 'mass', true),
    lam: V.of('linearDensity', '\\lambda', 'linearDensity', true, [0, Infinity]),
    xc: V.coord('x_{CM}', 'xcm'),
  },
  order: ['L', 'M', 'lam', 'xc'],
  eqs: [
    eq('r1', 'M = lam*L', { label: '(\\lambda)', tex: '\\lambda = \\frac{M}{L} = \\frac{dm}{dx}', note: 'lambda' }),
    eq('r2', 'xc = 1/2*L', { label: '(x_{CM})', tex: 'x_{CM} = \\frac{1}{M}\\int_0^L x\\,\\lambda\\,dx = \\frac{\\lambda L^2}{2M} = \\frac{L}{2}', note: 'rodU' }),
  ],
  motion: v => (has(v, 'L', 'xc') ? STATIC({ ...v, duration: 3 }) : null),
  legend: tk => [{ color: 'third', label: tk('legendDm', 'element dm and centre of mass') }],
  draw: (ctx, w, h, m, time, c) => drawRod(ctx, w, h, m, time, c, () => 0.6),
  presets: [{ id: 'rod', data: { L: [1.2, 'm'], M: [0.6, 'kg'] }, asked: ['xc', 'lam'] }],
}

const rodLinear = {
  id: 'rodLinear', group: 'continuous',
  vars: {
    L: V.length('L', 'length'),
    al: V.of('densityGradient', '\\alpha', 'densityGradient', false, [0, Infinity]),
    M: V.mass('M', 'mass'),
    xc: V.coord('x_{CM}', 'xcm'),
  },
  order: ['L', 'al', 'M', 'xc'],
  eqs: [
    eq('q1', 'M = 1/2*al*L^2', { label: '(M)', tex: 'M = \\int_0^L \\alpha x\\,dx = \\frac{\\alpha L^2}{2}', note: 'massIntegral' }),
    eq('q2', 'xc = 2/3*L', { label: '(x_{CM})', tex: 'x_{CM} = \\frac{1}{M}\\int_0^L \\alpha x^2\\,dx = \\frac{\\alpha L^3}{3M} = \\frac23 L', note: 'rodL' }),
  ],
  motion: v => (has(v, 'L', 'xc') ? STATIC({ ...v, duration: 3 }) : null),
  legend: tk => [{ color: 'third', label: tk('legendDm', 'element dm and centre of mass') }],
  draw: (ctx, w, h, m, time, c) => drawRod(ctx, w, h, m, time, c, u => u),
  presets: [{ id: 'rodAlpha', data: { L: [2, 'm'], M: [3, 'kg'] }, asked: ['xc', 'al'] }],
}

const triangle = {
  id: 'triangle', group: 'continuous',
  vars: {
    a: V.length('a', 'base'),
    b: V.length('b', 'height'),
    xc: V.coord('x_{CM}', 'xcm'),
    yc: V.coord('y_{CM}', 'ycm', true),
    t: V.length('t', 'thickness', true),
    rho: V.of('density', '\\rho', 'density', true, [0, Infinity]),
    M: V.mass('M', 'mass', true),
  },
  order: ['a', 'b', 'xc', 'yc', 't', 'rho', 'M'],
  eqs: [
    eq('t1', 'xc = 2/3*a', { label: '(x_{CM})', tex: 'x_{CM} = \\frac{1}{M}\\int x\\,dm = \\frac{2}{ab}\\int_0^a x\\left(\\frac{b}{a}x\\right)dx = \\frac23 a', note: 'triX' }),
    eq('t2', 'yc = 1/3*b', { label: '(y_{CM})', tex: 'y_{CM} = \\frac13 b', note: 'triY' }),
    eq('t3', 'M = 1/2*rho*a*b*t', { label: '(M)', tex: 'M = \\rho V = \\rho\\,\\tfrac12 a b t', note: 'triM' }),
  ],
  motion: v => (has(v, 'a', 'b', 'xc') ? STATIC({ ...v, duration: 3 }) : null),
  legend: tk => [{ color: 'third', label: tk('legendDm', 'element dm and centre of mass') }],
  draw(ctx, w, h, m, time, c) {
    const { a, b } = m
    const view = new View(w, h, [-0.1 * a, 1.1 * a, -0.15 * b, 1.6 * b], { l: 24, r: 24, t: 20, b: 24 })
    const X = view.X.bind(view)
    const Y = view.Y.bind(view)
    ctx.save()
    ctx.fillStyle = c.soft
    ctx.strokeStyle = c.primary
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(a), Y(0)); ctx.lineTo(X(a), Y(b)); ctx.closePath(); ctx.fill(); ctx.stroke()
    const u = (time / m.duration) % 1
    const sx = u * a
    const dx = a / 40
    ctx.fillStyle = c.third
    ctx.globalAlpha = 0.75
    ctx.fillRect(X(sx), Y(b / a * (sx + dx)), X(dx) - X(0), Y(0) - Y(b / a * (sx + dx)))
    ctx.globalAlpha = 1
    ctx.strokeStyle = c.text
    ctx.lineWidth = 1.2
    const yc = b / 3
    ctx.beginPath(); ctx.moveTo(X(m.xc), Y(1.55 * b)); ctx.lineTo(X(m.xc), Y(b / a * m.xc)); ctx.stroke()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = c.muted
    ctx.beginPath(); ctx.moveTo(X(m.xc), Y(b / a * m.xc)); ctx.lineTo(X(m.xc), Y(0)); ctx.stroke()
    ctx.restore()
    mathLabel(ctx, 'dm', X(sx) + 6, Y(b / a * sx) - 12, { color: c.third, size: 13 })
    cmMark(ctx, X(m.xc), Y(yc), c, 7, c.third)
    dimLine(ctx, X(0), Y(0) + 14, X(a), Y(0) + 14, 'a', { color: c.muted })
    dimLine(ctx, X(a) + 14, Y(0), X(a) + 14, Y(b), 'b', { color: c.muted })
  },
  presets: [{ id: 'sign', data: { a: [0.6, 'm'], b: [0.35, 'm'] }, asked: ['xc'] }],
}

// ── Exploding rocket ────────────────────────────────────────────────────────

const rocket = {
  id: 'rocket', group: 'system', usesG: true,
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    m3: V.mass('m_3', 'mass3'),
    V: V.vel('V', 'rocketVelocity'),
    u1: V.vel('v_1', 'fragment1Vy'),
    u2: V.vel('v_2', 'fragment2Vx'),
    v3x: V.vel('v_{3x}', 'fragment3Vx'),
    v3y: V.vel('v_{3y}', 'fragment3Vy'),
    v3: V.speed('v_3', 'fragment3Speed', true),
    th3: V.angle('\\theta_3', 'fragment3Angle', -180, 180, true),
  },
  order: ['m1', 'm2', 'm3', 'V', 'u1', 'u2', 'v3x', 'v3y', 'v3', 'th3'],
  eqs: [
    eq('x1', '0 = m2*u2 + m3*v3x', { label: '(x)', tex: 'p_{xi} = 0 = m_2 v_2 + m_3 v_{3x}', note: 'explX' }),
    eq('y1', 'm1*V + m2*V + m3*V = m1*u1 + m3*v3y', { label: '(y)', tex: '(m_1 + m_2 + m_3)\\,V = m_1 v_1 + m_3 v_{3y}', note: 'explY' }),
    eq('mg', 'v3^2 = v3x^2 + v3y^2', { label: '(v_3)', note: 'magnitude' }),
    eq('dc', 'v3*cos(th3) = v3x', { label: '(\\theta_3)', note: 'direction' }),
    eq('ds', 'v3*sin(th3) = v3y', { label: "(\\theta_3')", note: 'direction' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantSystem', 'The centre of mass does not notice the explosion'),
    tag: '\\Sigma\\vec F_{ext} \\approx 0',
    eqs: [
      'M\\vec v_{CM} = \\sum_i m_i\\vec v_i = \\vec p_{tot}',
      '\\vec p_i = M\\vec V = \\vec p_f = m_1\\vec v_1 + m_2\\vec v_2 + m_3\\vec v_3',
      `\\vec v_3 = (${num(v.v3x)}\\,\\hat\\imath + ${num(v.v3y)}\\,\\hat\\jmath)\\,\\text{m/s}`,
    ],
    note: tk('variantSystemNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'm1', 'm2', 'm3', 'V', 'u1', 'u2', 'v3x', 'v3y')) return null
    const g = page.g
    const te = 1
    const T = te + 1.6
    const fall = s => -0.5 * g * s * s
    const frag = [[0, v.u1], [v.u2, 0], [v.v3x, v.v3y]]
    const pos = (i, tt) => (tt < te ? [0, v.V * (tt - te) + fall(tt - te)] : [frag[i][0] * (tt - te), frag[i][1] * (tt - te) + fall(tt - te)])
    const M = v.m1 + v.m2 + v.m3
    const cm = tt => {
      const ms = [v.m1, v.m2, v.m3]
      let x = 0
      let y = 0
      for (let i = 0; i < 3; i++) { const [px, py] = pos(i, tt); x += ms[i] * px; y += ms[i] * py }
      return [x / M, y / M]
    }
    return { ...v, te, duration: T, pos, cm, frag }
  },
  plots: (m, page, tk) => [
    { id: 'y', title: tk('plotYfr', 'Height of the fragments and of the CM'), note: tk('plotYfrNote', ''), cfg: { xLabel: 't (s)', yLabel: 'y (m)', yUnit: 'm', series: [0, 1, 2].map(i => ({ fn: tt => m.pos(i, tt)[1], color: ['primary', 'second', 'fourth'][i] })).concat([{ fn: tt => m.cm(tt)[1], color: 'third', dash: [6, 4] }]) } },
    { id: 'x', title: tk('plotXfr', 'Horizontal position of the fragments and of the CM'), note: tk('plotXfrNote', ''), cfg: { xLabel: 't (s)', yLabel: 'x (m)', yUnit: 'm', series: [0, 1, 2].map(i => ({ fn: tt => m.pos(i, tt)[0], color: ['primary', 'second', 'fourth'][i] })).concat([{ fn: tt => m.cm(tt)[0], color: 'third', dash: [6, 4] }]) } },
  ],
  events(m, page, tk) {
    const M = m.m1 + m.m2 + m.m3
    const v3 = Math.hypot(m.v3x, m.v3y)
    return [{
      title: tk('evExplode', 'The explosion'), t: m.te,
      lines: [
        `\\vec p_i = M\\vec V = ${num(M * m.V)}\\,\\hat\\jmath\\;${KGMS}`,
        `\\vec p_f = ${num(m.m2 * m.u2 + m.m3 * m.v3x)}\\,\\hat\\imath + ${num(m.m1 * m.u1 + m.m3 * m.v3y)}\\,\\hat\\jmath\\;${KGMS}`,
        `v_3 = ${num(v3)}\\,\\text{m/s},\\qquad \\theta_3 = ${num(Math.atan2(m.v3y, m.v3x) / RAD)}^\\circ`,
        `\\vec v_{CM} = \\frac{\\vec p_{tot}}{M} = ${num(m.V)}\\,\\hat\\jmath\\;\\text{m/s}`,
      ],
    }]
  },
  legend: tk => [
    { color: 'primary', label: tk('legendFrag1', 'fragment 1') },
    { color: 'second', label: tk('legendFrag2', 'fragment 2') },
    { color: 'fourth', label: tk('legendFrag3', 'fragment 3') },
    { color: 'third', label: tk('legendCm', 'centre of mass') },
  ],
  draw(ctx, w, h, m, time, c) {
    const T = m.duration
    const xs = [0]
    const ys = [0]
    for (let k = 0; k <= 40; k++) {
      const tt = T * k / 40
      for (let i = 0; i < 3; i++) { const [x, y] = m.pos(i, tt); xs.push(x); ys.push(y) }
    }
    const view = new View(w, h, boxAround(xs, ys, 0.08), { l: 20, r: 20, t: 70, b: 20 })
    const colors = [c.primary, c.second, c.fourth]
    for (let i = 0; i < 3; i++) {
      const pts = []
      for (let k = 0; k <= 60; k++) {
        const tt = Math.min(time, T) * k / 60
        if (tt < m.te) continue
        const [x, y] = m.pos(i, tt)
        pts.push([view.X(x), view.Y(y)])
      }
      trail(ctx, pts, colors[i])
    }
    const cmPts = []
    for (let k = 0; k <= 60; k++) {
      const [x, y] = m.cm(Math.min(time, T) * k / 60)
      cmPts.push([view.X(x), view.Y(y)])
    }
    trail(ctx, cmPts, c.third, { dash: [6, 4] })
    if (time < m.te) {
      const [x, y] = m.pos(0, time)
      ctx.save()
      ctx.fillStyle = c.text
      ctx.beginPath(); ctx.moveTo(view.X(x), view.Y(y) - 16); ctx.lineTo(view.X(x) - 6, view.Y(y) + 8); ctx.lineTo(view.X(x) + 6, view.Y(y) + 8); ctx.closePath(); ctx.fill()
      ctx.restore()
    } else {
      const vmax = Math.max(Math.abs(m.u1), Math.abs(m.u2), Math.hypot(m.v3x, m.v3y), 1e-9)
      for (let i = 0; i < 3; i++) {
        const [x, y] = m.pos(i, time)
        const vx = m.frag[i][0]
        const vy = m.frag[i][1]
        puck(ctx, view.X(x), view.Y(y), 7, colors[i], '', c)
        if (time - m.te < 0.5) polarArrow(ctx, view.X(x), view.Y(y), Math.atan2(vy, vx), 55 * Math.hypot(vx, vy) / vmax, colors[i], `v_${i + 1}`, 2)
      }
    }
    const [cx, cy] = m.cm(time)
    cmMark(ctx, view.X(cx), view.Y(cy), c, 7, c.third)
    readout(ctx, c, [['t', time, 's'], ['y_{CM}', cy, 'm']])
  },
  presets: [
    { id: 'rocket', data: { m1: [1, 'kg'], m2: [1, 'kg'], m3: [1, 'kg'], V: [300, 'm/s'], u1: [450, 'm/s'], u2: [240, 'm/s'] }, asked: ['v3x', 'v3y', 'v3', 'th3'] },
  ],
}

const topic = makeSetupTopic({ key: 'centerOfMass', setups: [two, three, rodUniform, rodLinear, triangle, rocket] })

export default {
  main() {
    new TopicPage(topic).main()
  },
}
