// Collisions: momentum is always conserved during the impact; the kinetic
// energy only in the elastic case. One-dimensional perfectly inelastic and
// elastic collisions, the ballistic pendulum, a bullet that knocks a block off
// a table, the stacked balls, the crash at an intersection and the oblique
// (glancing) collision in two dimensions.

import { eq } from '../algebra.js'
import { TopicPage } from '../topicPage.js'
import { makeSetupTopic, V, num, has } from '../setups.js'
import { View, arrow, mathLabel, readout, text, dimLine, trail, vruler } from '../draw.js'
import { box, bars, hArrow, puck, polarArrow, radiusFor } from '../bodies.js'

const RAD = Math.PI / 180
const KGMS = '\\text{kg}\\cdot\\text{m/s}'
const ENERGY = (sym, name, optional = true, range = null) => V.of('energy', sym, name, optional, range)
const LOSS = () => ENERGY('Q', 'energyLoss', true, [0, Infinity])

function sampleRange(fns, T, n = 120) {
  let lo = Infinity
  let hi = -Infinity
  for (const f of fns) {
    for (let i = 0; i <= n; i++) {
      const y = f(T * i / n)
      if (Number.isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y) }
    }
  }
  if (!Number.isFinite(lo)) return [-1, 1]
  if (hi - lo < 1e-9) { lo -= 1; hi += 1 }
  return [lo, hi]
}

function hline(ctx, x0, x1, y, c) {
  ctx.save()
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
  ctx.restore()
}

// ── One dimension: shared timeline and drawing ──────────────────────────────

function line1d(m1, m2, u1, u2, w1, w2) {
  const tc = 1.5
  const vel1 = tt => (tt < tc ? u1 : w1)
  const vel2 = tt => (tt < tc ? u2 : w2)
  return {
    tc, duration: 3.5, approach: u1 > u2,
    x1: tt => vel1(tt) * (tt - tc),
    x2: tt => vel2(tt) * (tt - tc),
    vel1, vel2,
    p1: tt => m1 * vel1(tt),
    p2: tt => m2 * vel2(tt),
    pt: tt => m1 * vel1(tt) + m2 * vel2(tt),
    K: tt => 0.5 * m1 * vel1(tt) ** 2 + 0.5 * m2 * vel2(tt) ** 2,
    Ki: 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2,
  }
}

function draw1d(ctx, w, h, m, time, c, tk) {
  const mMax = Math.max(m.m1, m.m2)
  const r1 = radiusFor(m.m1, mMax)
  const r2 = radiusFor(m.m2, mMax)
  const [lo, hi] = sampleRange([m.x1, m.x2], m.duration)
  const view = View.strip(w, h, lo, hi, 0.46, 30 + 2 * Math.max(r1, r2))
  const y = view.oy
  hline(ctx, 8, w - 8, y + Math.max(r1, r2) + 2, c)
  const c1 = view.X(m.x1(time)) - r1
  const c2 = view.X(m.x2(time)) + r2
  puck(ctx, c1, y + Math.max(r1, r2) - r1, r1, c.primary, 'm_1', c)
  puck(ctx, c2, y + Math.max(r1, r2) - r2, r2, c.second, 'm_2', c)
  const vmax = Math.max(Math.abs(m.vel1(0)), Math.abs(m.vel2(0)), Math.abs(m.vel1(m.duration)), Math.abs(m.vel2(m.duration)), 1e-9)
  hArrow(ctx, c1, y + Math.max(r1, r2) - 2 * r1 - 12, m.vel1(time), vmax, 60, c.primary, 'v_1')
  hArrow(ctx, c2, y + Math.max(r1, r2) - 2 * r2 - 12, m.vel2(time), vmax, 60, c.second, 'v_2')
  readout(ctx, c, [['t', time, 's'], ['p', m.pt(time), 'kg·m/s'], ['K', m.K(time), 'J']])
  const bw = Math.min(250, (w - 36) / 2)
  bars(ctx, c, {
    x: 12, y: h - 72, w: bw, unit: 'kg·m/s', title: tk('barsP', 'momentum'),
    max: Math.max(Math.abs(m.p1(0)), Math.abs(m.p2(0)), Math.abs(m.p1(m.duration)), Math.abs(m.p2(m.duration)), Math.abs(m.pt(0)), 1e-9),
    items: [
      { label: 'p_1', value: m.p1(time), color: 'primary' },
      { label: 'p_2', value: m.p2(time), color: 'second' },
      { label: 'p', value: m.pt(time), color: 'third', total: true },
    ],
  })
  bars(ctx, c, {
    x: 24 + bw, y: h - 42, w: bw, unit: 'J', title: tk('barsK', 'kinetic energy'),
    max: Math.max(m.Ki, 1e-9),
    items: [{ label: 'K', value: m.K(time), color: 'fourth' }],
  })
  if (!m.approach) text(ctx, tk('noApproach', 'With these velocities body 1 never reaches body 2.'), w - 12, 16, { color: c.third, size: 12, align: 'right' })
}

function plots1d(m, tk) {
  return [
    {
      id: 'p', title: tk('plotP', 'Momentum \\(p(t)\\)'),
      note: tk('plotPNote', ''),
      cfg: { xLabel: 't (s)', yLabel: 'p (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1, color: 'primary', jumps: true }, { fn: m.p2, color: 'second', jumps: true }, { fn: m.pt, color: 'third', dash: [6, 4] }] },
    },
    {
      id: 'K', title: tk('plotK', 'Kinetic energy \\(K(t)\\)'),
      note: tk('plotKNote', ''),
      cfg: { xLabel: 't (s)', yLabel: 'K (J)', yUnit: 'J', series: [{ fn: m.K, color: 'fourth', jumps: true }] },
    },
  ]
}

const legend1d = tk => [
  { color: 'primary', label: tk('legendBody1', 'body 1') },
  { color: 'second', label: tk('legendBody2', 'body 2') },
  { color: 'third', label: tk('legendTotal', 'total momentum') },
]

// ── Perfectly inelastic, 1D ─────────────────────────────────────────────────

const inelastic = {
  id: 'inelastic', group: 'oneDim',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    v1: V.vel('v_{1i}', 'initialVelocity1'),
    v2: V.vel('v_{2i}', 'initialVelocity2'),
    vf: V.vel('v_f', 'commonFinalVelocity'),
    Ki: ENERGY('K_i', 'initialKinetic'),
    Kf: ENERGY('K_f', 'finalKinetic'),
    Q: LOSS(),
    r: V.of('none', 'r', 'keptFraction', true, [0, 1]),
  },
  order: ['m1', 'm2', 'v1', 'v2', 'vf', 'Ki', 'Kf', 'Q', 'r'],
  eqs: [
    eq('c1', 'm1*v1 + m2*v2 = m1*vf + m2*vf', { label: '(P)', tex: 'm_1 v_{1i} + m_2 v_{2i} = (m_1 + m_2)\\,v_f', note: 'momentum' }),
    eq('c2', 'Ki = 1/2*m1*v1^2 + 1/2*m2*v2^2', { label: '(K_i)', note: 'kinetic' }),
    eq('c3', 'Kf = 1/2*m1*vf^2 + 1/2*m2*vf^2', { label: '(K_f)', tex: 'K_f = \\tfrac12 (m_1 + m_2)\\,v_f^2', note: 'kinetic' }),
    eq('c4', 'Ki = Kf + Q', { label: '(E)', note: 'losses' }),
    eq('c5', 'r*Ki = Kf', { label: '(r)', tex: 'r = \\frac{K_f}{K_i}', note: 'fraction' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantInelastic', 'Perfectly inelastic: the bodies stay together'),
    tag: '\\vec p_i = \\vec p_f',
    eqs: [
      'v_f = \\frac{m_1 v_{1i} + m_2 v_{2i}}{m_1 + m_2}',
      `v_f = \\frac{(${num(v.m1)})(${num(v.v1)}) + (${num(v.m2)})(${num(v.v2)})}{${num(v.m1)} + ${num(v.m2)}} = ${num(v.vf)}\\,\\text{m/s}`,
      'K_i = K_f + Q,\\qquad Q > 0',
    ],
    note: tk('variantInelasticNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm1', 'm2', 'v1', 'v2', 'vf')) return null
    return { ...v, ...line1d(v.m1, v.m2, v.v1, v.v2, v.vf, v.vf) }
  },
  plots: (m, page, tk) => plots1d(m, tk),
  events(m, page, tk) {
    const Kf = 0.5 * (m.m1 + m.m2) * m.vf ** 2
    return [{
      title: tk('evStick', 'They collide and stay together'), t: m.tc,
      lines: [
        `p_i = ${num(m.m1 * m.v1 + m.m2 * m.v2)}\\,${KGMS} = p_f = (m_1 + m_2)\\,v_f = ${num((m.m1 + m.m2) * m.vf)}\\,${KGMS}`,
        `K_i = ${num(m.Ki)}\\,\\text{J},\\qquad K_f = ${num(Kf)}\\,\\text{J}`,
        `Q = K_i - K_f = ${num(m.Ki - Kf)}\\,\\text{J},\\qquad \\frac{K_f}{K_i} = ${num(m.Ki > 0 ? Kf / m.Ki : NaN)}`,
      ],
    }]
  },
  legend: legend1d,
  draw: draw1d,
  presets: [
    { id: 'traffic', data: { m1: [1800, 'kg'], m2: [900, 'kg'], v1: [0, 'm/s'], v2: [20, 'm/s'] }, asked: ['vf', 'r'] },
    { id: 'carts', data: { m1: [0.5, 'kg'], m2: [0.3, 'kg'], v1: [2, 'm/s'], v2: [-4, 'm/s'] }, asked: ['vf', 'Q'] },
    { id: 'tackle', data: { m1: [90, 'kg'], m2: [110, 'kg'], v1: [5, 'm/s'], vf: [0, 'm/s'] }, asked: ['v2', 'Q'] },
  ],
}

// ── Elastic, 1D ─────────────────────────────────────────────────────────────

const elastic = {
  id: 'elastic', group: 'oneDim',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    v1: V.vel('v_{1i}', 'initialVelocity1'),
    v2: V.vel('v_{2i}', 'initialVelocity2'),
    v1f: V.vel('v_{1f}', 'finalVelocity1'),
    v2f: V.vel('v_{2f}', 'finalVelocity2'),
    Ki: ENERGY('K_i', 'initialKinetic'),
    Kf: ENERGY('K_f', 'finalKinetic'),
  },
  order: ['m1', 'm2', 'v1', 'v2', 'v1f', 'v2f', 'Ki', 'Kf'],
  eqs: [
    eq('e1', 'm1*v1 + m2*v2 = m1*v1f + m2*v2f', { label: '(P)', tex: 'm_1 v_{1i} + m_2 v_{2i} = m_1 v_{1f} + m_2 v_{2f}', note: 'momentum' }),
    eq('e2', 'v1 - v2 = v2f - v1f', { label: '(R)', tex: 'v_{1i} - v_{2i} = -(v_{1f} - v_{2f})', note: 'relative' }),
    eq('e3', 'Ki = 1/2*m1*v1^2 + 1/2*m2*v2^2', { label: '(K_i)', note: 'kinetic' }),
    eq('e4', 'Kf = 1/2*m1*v1f^2 + 1/2*m2*v2f^2', { label: '(K_f)', note: 'kinetic' }),
    eq('e5', 'Ki = Kf', { label: '(E)', tex: 'K_i = K_f', note: 'elasticE' }),
  ],
  variant(v, page, tk) {
    const S = v.m1 + v.m2
    const ok = has(v, 'm1', 'm2', 'v1', 'v2')
    return {
      title: tk('variantElastic', 'Elastic: final velocities from the initial ones'),
      tag: 'K_i = K_f',
      eqs: [
        'v_{1f} = \\left(\\frac{m_1 - m_2}{m_1 + m_2}\\right) v_{1i} + \\left(\\frac{2 m_2}{m_1 + m_2}\\right) v_{2i}',
        'v_{2f} = \\left(\\frac{2 m_1}{m_1 + m_2}\\right) v_{1i} + \\left(\\frac{m_2 - m_1}{m_1 + m_2}\\right) v_{2i}',
        ...(ok ? [
          `v_{1f} = (${num((v.m1 - v.m2) / S)})(${num(v.v1)}) + (${num(2 * v.m2 / S)})(${num(v.v2)}) = ${num(((v.m1 - v.m2) * v.v1 + 2 * v.m2 * v.v2) / S)}\\,\\text{m/s}`,
          `v_{2f} = (${num(2 * v.m1 / S)})(${num(v.v1)}) + (${num((v.m2 - v.m1) / S)})(${num(v.v2)}) = ${num((2 * v.m1 * v.v1 + (v.m2 - v.m1) * v.v2) / S)}\\,\\text{m/s}`,
        ] : []),
      ],
      note: tk('variantElasticNote', ''),
    }
  },
  motion(v) {
    if (!has(v, 'm1', 'm2', 'v1', 'v2', 'v1f', 'v2f')) return null
    return { ...v, ...line1d(v.m1, v.m2, v.v1, v.v2, v.v1f, v.v2f) }
  },
  plots: (m, page, tk) => plots1d(m, tk),
  events(m, page, tk) {
    const Kf = 0.5 * m.m1 * m.v1f ** 2 + 0.5 * m.m2 * m.v2f ** 2
    return [{
      title: tk('evBounce', 'Elastic collision'), t: m.tc,
      lines: [
        `p_i = ${num(m.m1 * m.v1 + m.m2 * m.v2)}\\,${KGMS} = p_f = ${num(m.m1 * m.v1f + m.m2 * m.v2f)}\\,${KGMS}`,
        `K_i = ${num(m.Ki)}\\,\\text{J} = K_f = ${num(Kf)}\\,\\text{J}`,
        `v_{1i} - v_{2i} = ${num(m.v1 - m.v2)}\\,\\text{m/s},\\qquad v_{2f} - v_{1f} = ${num(m.v2f - m.v1f)}\\,\\text{m/s}`,
        ...(m.Ki > 0 ? [`\\frac{K_{2f} - K_{2i}}{K_i} = ${num((0.5 * m.m2 * (m.v2f ** 2 - m.v2 ** 2)) / m.Ki)}`] : []),
      ],
    }]
  },
  legend: legend1d,
  draw: draw1d,
  presets: [
    { id: 'billiard', data: { m1: [0.17, 'kg'], m2: [0.17, 'kg'], v1: [2, 'm/s'], v2: [0, 'm/s'] }, asked: ['v1f', 'v2f'] },
    { id: 'heavy', data: { m1: [2, 'kg'], m2: [0.5, 'kg'], v1: [3, 'm/s'], v2: [0, 'm/s'] }, asked: ['v1f', 'v2f'] },
    { id: 'light', data: { m1: [0.5, 'kg'], m2: [2, 'kg'], v1: [3, 'm/s'], v2: [0, 'm/s'] }, asked: ['v1f', 'v2f'] },
    { id: 'headOn', data: { m1: [1, 'kg'], m2: [2, 'kg'], v1: [4, 'm/s'], v2: [-2, 'm/s'] }, asked: ['v1f', 'v2f'] },
    { id: 'neutron', data: { m1: [1, 'kg'], m2: [12, 'kg'], v1: [1, 'm/s'], v2: [0, 'm/s'] }, asked: ['v1f', 'v2f'] },
  ],
}

// ── Ballistic pendulum ──────────────────────────────────────────────────────

const ballistic = {
  id: 'ballistic', group: 'pendulum', usesG: true,
  vars: {
    m1: V.mass('m_1', 'bulletMass'),
    m2: V.mass('m_2', 'blockMass'),
    v1: V.speed('v_{1A}', 'bulletSpeed'),
    vB: V.speed('v_B', 'speedAfterImpact'),
    h: V.length('h', 'height'),
    KA: ENERGY('K_A', 'initialKinetic'),
    KB: ENERGY('K_B', 'finalKinetic'),
    Q: LOSS(),
  },
  order: ['m1', 'm2', 'v1', 'vB', 'h', 'KA', 'KB', 'Q'],
  eqs: [
    eq('b1', 'm1*v1 = m1*vB + m2*vB', { label: '(P)', tex: 'm_1 v_{1A} + 0 = (m_1 + m_2)\\,v_B', note: 'ballisticP' }),
    eq('b2', '1/2*m1*vB^2 + 1/2*m2*vB^2 = m1*g*h + m2*g*h', { label: '(E)', tex: '\\tfrac12 (m_1 + m_2)\\,v_B^2 = (m_1 + m_2)\\,g h', note: 'ballisticE' }),
    eq('b3', 'KA = 1/2*m1*v1^2', { label: '(K_A)', note: 'kinetic' }),
    eq('b4', 'KB = 1/2*m1*vB^2 + 1/2*m2*vB^2', { label: '(K_B)', tex: 'K_B = \\tfrac12 (m_1 + m_2)\\,v_B^2', note: 'kinetic' }),
    eq('b5', 'KA = KB + Q', { label: '(Q)', tex: 'K_A = K_B + Q', note: 'losses' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantBallistic', 'Two stages: collision, then swing'),
    tag: 'P, E',
    eqs: [
      'v_B = \\frac{m_1 v_{1A}}{m_1 + m_2}\\qquad K_B = \\frac{m_1^2 v_{1A}^2}{2\\,(m_1 + m_2)}',
      'K_B + U_B = K_C + U_C \\;\\Rightarrow\\; \\frac{m_1^2 v_{1A}^2}{2\\,(m_1 + m_2)} = (m_1 + m_2)\\,g h',
      `v_{1A} = \\left(\\frac{m_1 + m_2}{m_1}\\right)\\sqrt{2 g h} = ${num(v.v1)}\\,\\text{m/s}`,
    ],
    note: tk('variantBallisticNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'm1', 'm2', 'v1', 'vB', 'h') || !(v.h > 0)) return null
    const g = page.g
    const L = Math.max(1, 1.6 * v.h)
    const thMax = Math.acos(Math.max(-1, 1 - v.h / L))
    const tc = 0.6
    const Tq = Math.PI / 2 * Math.sqrt(L / g)
    const M = v.m1 + v.m2
    const th = tt => (tt < tc ? 0 : thMax * Math.sin(Math.PI / 2 * Math.min(1, (tt - tc) / Tq)))
    const U = tt => M * g * L * (1 - Math.cos(th(tt)))
    const KA = 0.5 * v.m1 * v.v1 ** 2
    const KB = 0.5 * M * v.vB ** 2
    const K = tt => (tt < tc ? KA : Math.max(0, KB - U(tt)))
    return { ...v, L, thMax, tc, Tq, duration: tc + Tq + 0.5, th, U, K, E: tt => K(tt) + U(tt), KA, KB }
  },
  plots: (m, page, tk) => [{
    id: 'E', title: tk('plotEnergy', 'Energy of the system'),
    note: tk('plotEnergyNote', ''),
    cfg: { xLabel: 't (s)', yLabel: 'E (J)', yUnit: 'J', series: [{ fn: m.K, color: 'fourth', jumps: true }, { fn: m.U, color: 'second' }, { fn: m.E, color: 'third', dash: [6, 4], jumps: true }] },
  }],
  events(m, page, tk) {
    return [
      {
        title: tk('evEmbed', 'The bullet embeds in the block'), t: m.tc,
        lines: [
          `v_B = \\frac{m_1 v_{1A}}{m_1 + m_2} = ${num(m.vB)}\\,\\text{m/s}`,
          `K_A = ${num(m.KA)}\\,\\text{J} \\;\\to\\; K_B = ${num(m.KB)}\\,\\text{J}`,
          `\\frac{K_B}{K_A} = \\frac{m_1}{m_1 + m_2} = ${num(m.KB / m.KA)}`,
        ],
      },
      {
        title: tk('evTop', 'Highest point'), t: m.tc + m.Tq,
        lines: [`h = \\frac{v_B^2}{2g} = ${num(m.h)}\\,\\text{m}`, `U_C = (m_1 + m_2)\\,g h = ${num((m.m1 + m.m2) * page.g * m.h)}\\,\\text{J} = K_B`],
      },
    ]
  },
  legend: tk => [
    { color: 'fourth', label: tk('legendK', 'kinetic energy') },
    { color: 'second', label: tk('legendU', 'potential energy') },
    { color: 'third', label: tk('legendE', 'total mechanical energy') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const L = m.L
    const view = new View(w, h, [-1.25 * L, 1.05 * L, -0.25 * L, L * 1.08], { l: 20, r: 20, t: 70, b: 20 })
    const px = view.X(0)
    const py = view.Y(L)
    ctx.save()
    ctx.fillStyle = c.grid
    ctx.fillRect(px - 0.45 * L * view.s, py - 8, 0.9 * L * view.s, 8)
    ctx.restore()
    const th = m.th(time)
    const bx = view.X(L * Math.sin(th))
    const by = view.Y(L - L * Math.cos(th))
    const bw = 0.32 * L * view.s
    const bhh = 0.2 * L * view.s
    ctx.save()
    ctx.strokeStyle = c.text
    ctx.lineWidth = 1.2
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(px + s * bw * 0.35, py); ctx.lineTo(bx + s * bw * 0.35, by - bhh / 2); ctx.stroke()
    }
    ctx.restore()
    if (time > 0.05 && th > 0.001) {
      ctx.save()
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = c.muted
      ctx.strokeRect(view.X(0) - bw / 2, view.Y(0) - bhh / 2, bw, bhh)
      ctx.restore()
    }
    box(ctx, bx, by, bw, bhh, 0, { fill: c.soft, stroke: c.second, label: 'm_2' })
    if (time < m.tc) {
      const u = time / m.tc
      const xb = view.X(-1.15 * L + u * (1.15 * L - 0.16 * L))
      ctx.save()
      ctx.fillStyle = c.primary
      ctx.beginPath(); ctx.ellipse(xb, view.Y(0), 7, 3.5, 0, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      arrow(ctx, xb - 34, view.Y(0) - 12, xb - 4, view.Y(0) - 12, { color: c.primary, width: 2 })
      mathLabel(ctx, 'v_{1A}', xb - 36, view.Y(0) - 24, { color: c.primary, size: 13 })
    } else {
      const vNow = Math.sqrt(Math.max(0, 2 * m.K(time) / (m.m1 + m.m2)))
      if (vNow > 1e-6) {
        const dir = [Math.cos(th), Math.sin(th)]
        arrow(ctx, bx, by - bhh, bx + dir[0] * 50 * vNow / m.vB, by - bhh - dir[1] * 50 * vNow / m.vB, { color: c.third, width: 2.2 })
      }
    }
    if (time >= m.tc + m.Tq - 1e-6) dimLine(ctx, view.X(L * 0.75), view.Y(0), view.X(L * 0.75), view.Y(m.h), 'h', { color: c.muted })
    readout(ctx, c, [['t', time, 's'], ['K', m.K(time), 'J'], ['U', m.U(time), 'J']])
  },
  presets: [
    { id: 'ballistic', data: { m1: [5, 'g'], m2: [1, 'kg'], h: [5, 'cm'] }, asked: ['v1', 'Q'] },
    { id: 'ballisticH', data: { m1: [10, 'g'], m2: [2, 'kg'], v1: [300, 'm/s'] }, asked: ['vB', 'h'] },
  ],
}

// ── Bullet into a block at the edge of a table ──────────────────────────────

const table = {
  id: 'table', group: 'pendulum', usesG: true,
  vars: {
    m: V.mass('m', 'bulletMass'),
    M: V.mass('M', 'blockMass'),
    v: V.speed('v', 'bulletSpeed'),
    Vs: V.speed('V_s', 'exitSpeed'),
    h: V.length('h', 'tableHeight'),
    d: V.length('d', 'landingDistance'),
    tf: V.time('t_v', 'flightTime', true),
  },
  order: ['m', 'M', 'v', 'Vs', 'h', 'd', 'tf'],
  eqs: [
    eq('t1', 'm*v = m*Vs + M*Vs', { label: '(P)', tex: 'm v = (M + m)\\,V_s', note: 'tableP' }),
    eq('t2', 'h = 1/2*g*tf^2', { label: '(y)', note: 'fallTime' }),
    eq('t3', 'd = Vs*tf', { label: '(x)', note: 'range' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantTable', 'Collision, then a horizontal launch'),
    tag: 'P, MU + CL',
    eqs: [
      'V_s = \\frac{m}{M + m}\\,v',
      'h = \\tfrac12 g t_v^2,\\qquad d = V_s t_v \\;\\Rightarrow\\; V_s = d\\sqrt{\\frac{g}{2h}}',
      `v = \\frac{M + m}{m}\\,d\\,\\sqrt{\\frac{g}{2h}} = ${num(v.v)}\\,\\text{m/s}`,
    ],
    note: tk('variantTableNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'm', 'M', 'v', 'Vs', 'h') || !(v.h > 0)) return null
    const g = page.g
    const tf = Math.sqrt(2 * v.h / g)
    const tc = 0.5
    const x = tt => (tt < tc ? 0 : v.Vs * Math.min(tt - tc, tf))
    const y = tt => (tt < tc ? v.h : Math.max(0, v.h - 0.5 * g * Math.min(tt - tc, tf) ** 2))
    return { ...v, tf, tc, duration: tc + tf + 0.4, x, y, d: v.Vs * tf }
  },
  plots: (m, page, tk) => [
    { id: 'y', title: tk('plotY', 'Height \\(y(t)\\)'), note: tk('plotYNote', ''), cfg: { xLabel: 't (s)', yLabel: 'y (m)', yUnit: 'm', series: [{ fn: m.y, color: 'primary' }] } },
    { id: 'x', title: tk('plotXt', 'Horizontal position \\(x(t)\\)'), note: tk('plotXtNote', ''), cfg: { xLabel: 't (s)', yLabel: 'x (m)', yUnit: 'm', series: [{ fn: m.x, color: 'second' }] } },
  ],
  events: (m, page, tk) => [
    {
      title: tk('evHit', 'The bullet stays in the block'), t: m.tc,
      lines: [`V_s = \\frac{m v}{M + m} = ${num(m.Vs)}\\,\\text{m/s}`, `\\frac{K_f}{K_i} = \\frac{m}{M + m} = ${num(m.m / (m.M + m.m))}`],
    },
    {
      title: tk('evLand', 'It lands'), t: m.tc + m.tf,
      lines: [`t_v = \\sqrt{\\frac{2h}{g}} = ${num(m.tf)}\\,\\text{s}`, `d = V_s t_v = ${num(m.d)}\\,\\text{m}`],
    },
  ],
  legend: tk => [{ color: 'primary', label: tk('legendBlockBullet', 'block with the bullet') }],
  draw(ctx, w, h, m, time, c, tk) {
    const span = Math.max(m.d, m.h)
    const view = new View(w, h, [-0.75 * span, m.d + 0.25 * span, -0.05 * span, m.h + 0.35 * span], { l: 18, r: 18, t: 60, b: 28 })
    const X = x => view.X(x)
    const Y = y => view.Y(y)
    hline(ctx, 8, w - 8, Y(0), c)
    ctx.save()
    ctx.fillStyle = c.grid
    ctx.strokeStyle = c.muted
    ctx.fillRect(X(-0.7 * span), Y(m.h), X(0) - X(-0.7 * span), 6)
    ctx.lineWidth = 3
    for (const xl of [-0.6 * span, -0.06 * span]) { ctx.beginPath(); ctx.moveTo(X(xl), Y(m.h) + 6); ctx.lineTo(X(xl), Y(0)); ctx.stroke() }
    ctx.restore()
    const bs = 22
    const bx = X(m.x(time)) - bs / 2
    const by = Y(m.y(time)) - bs / 2
    if (time >= m.tc) {
      const pts = []
      for (let i = 0; i <= 40; i++) {
        const tt = m.tc + (Math.min(time, m.tc + m.tf) - m.tc) * i / 40
        pts.push([X(m.x(tt)) - bs / 2, Y(m.y(tt)) - bs / 2])
      }
      trail(ctx, pts, c.primary)
    }
    box(ctx, bx, by, bs, bs, 0, { fill: c.soft, stroke: c.primary, label: 'M' })
    if (time < m.tc) {
      const xb = X(-0.65 * span) + (bx - bs / 2 - X(-0.65 * span)) * time / m.tc
      ctx.save()
      ctx.fillStyle = c.second
      ctx.beginPath(); ctx.ellipse(xb, by, 6, 3, 0, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
    dimLine(ctx, X(0), Y(0) + 14, X(m.d), Y(0) + 14, 'd', { color: c.muted })
    dimLine(ctx, X(-0.7 * span) - 8, Y(0), X(-0.7 * span) - 8, Y(m.h), 'h', { color: c.muted, side: -1 })
    readout(ctx, c, [['t', time, 's'], ['x', m.x(time), 'm'], ['y', m.y(time), 'm']])
  },
  presets: [
    { id: 'table', data: { m: [8, 'g'], M: [250, 'g'], h: [1, 'm'], d: [2, 'm'] }, asked: ['v'] },
  ],
}

// ── Stacked balls ───────────────────────────────────────────────────────────

const stacked = {
  id: 'stacked', group: 'pendulum', usesG: true,
  vars: {
    M: V.mass('M', 'ballMass'),
    m: V.mass('m', 'tennisMass'),
    h: V.length('h', 'fallHeight'),
    Vg: V.speed('V', 'groundSpeed'),
    VF: V.vel('V_F', 'ballVelocity'),
    vf: V.vel('v_f', 'tennisVelocity'),
    H: V.length('H', 'reboundHeight'),
  },
  order: ['M', 'm', 'h', 'Vg', 'VF', 'vf', 'H'],
  eqs: [
    eq('s1', 'Vg^2 = 2*g*h', { label: '(1)', tex: '\\tfrac12 (M + m)\\,V^2 = (M + m)\\,g h \\;\\Rightarrow\\; V^2 = 2 g h', note: 'dropV' }),
    eq('s2', 'M*Vg - m*Vg = M*VF + m*vf', { label: '(P)', tex: 'M V - m V = M V_F + m v_f', note: 'stackP' }),
    eq('s3', 'Vg + Vg = vf - VF', { label: '(R)', tex: 'V - (-V) = -(V_F - v_f)', note: 'relative' }),
    eq('s4', 'vf^2 = 2*g*H', { label: '(2)', note: 'rebound' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantStacked', 'Bounce on the floor, then an elastic collision'),
    tag: tk('tagUp', 'up +'),
    eqs: [
      'v_f = \\frac{3M - m}{M + m}\\,V,\\qquad V_F = \\frac{M - 3m}{M + m}\\,V',
      `H = \\left(\\frac{3M - m}{M + m}\\right)^2 h = ${num(v.H)}\\,\\text{m}`,
    ],
    note: tk('variantStackedNote', ''),
  }),
  motion(v, page) {
    if (!has(v, 'M', 'm', 'h', 'Vg', 'VF', 'vf') || !(v.h > 0)) return null
    const g = page.g
    const Rb = 0.12
    const tf = Math.sqrt(2 * v.h / g)
    const up = Math.max(0.6, Math.max(v.vf, 0) / g)
    const yb = tt => (tt < tf ? v.h - 0.5 * g * tt * tt : Math.max(0, v.VF * (tt - tf) - 0.5 * g * (tt - tf) ** 2))
    const yt = tt => (tt < tf ? v.h + 2 * Rb - 0.5 * g * tt * tt : Math.max(0, 2 * Rb + v.vf * (tt - tf) - 0.5 * g * (tt - tf) ** 2))
    return { ...v, Rb, tf, duration: tf + up + 0.3, yb, yt, Hmax: 2 * Rb + Math.max(0, v.vf) ** 2 / (2 * g) }
  },
  plots: (m, page, tk) => [{
    id: 'y', title: tk('plotHeights', 'Height of each ball'),
    note: tk('plotHeightsNote', ''),
    cfg: { xLabel: 't (s)', yLabel: 'y (m)', yUnit: 'm', series: [{ fn: m.yt, color: 'primary' }, { fn: m.yb, color: 'second' }] },
  }],
  events: (m, page, tk) => [
    { title: tk('evGround', 'The basketball reaches the floor'), t: m.tf, lines: [`V = \\sqrt{2 g h} = ${num(m.Vg)}\\,\\text{m/s}`, `v_f = ${num(m.vf)}\\,\\text{m/s},\\qquad V_F = ${num(m.VF)}\\,\\text{m/s}`] },
    { title: tk('evRebound', 'Highest point of the tennis ball'), t: m.vf > 0 ? m.tf + m.vf / page.g : null, lines: [`H = \\frac{v_f^2}{2g} = ${num(m.vf ** 2 / (2 * page.g))}\\,\\text{m}`, `\\frac{H}{h} = ${num(m.vf ** 2 / (2 * page.g) / m.h)}`] },
  ],
  legend: tk => [
    { color: 'primary', label: tk('legendTennis', 'tennis ball') },
    { color: 'second', label: tk('legendBall', 'basketball') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const top = Math.max(m.h + 2 * m.Rb + 0.1, m.Hmax + 0.15)
    const view = new View(w, h, [-top * 0.5, top * 0.5, 0, top], { l: 60, r: 20, t: 18, b: 18 })
    hline(ctx, 8, w - 8, view.Y(0), c)
    vruler(ctx, view, 0, top, -top * 0.32, c)
    const Rb = Math.max(14, m.Rb * view.s)
    const rt = Math.max(6, Rb * 0.28)
    const ybPx = view.Y(m.yb(time)) - Rb
    const ytPx = Math.min(view.Y(m.yt(time)) - rt, ybPx - Rb - rt)
    puck(ctx, view.X(0), ybPx, Rb, c.second, 'M', c)
    puck(ctx, view.X(0), ytPx, rt, c.primary, '', c)
    if (time > m.tf && m.vf > 0) {
      ctx.save()
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = c.primary
      ctx.beginPath(); ctx.moveTo(view.X(0) - 40, view.Y(m.Hmax)); ctx.lineTo(view.X(0) + 40, view.Y(m.Hmax)); ctx.stroke()
      ctx.restore()
      mathLabel(ctx, 'H', view.X(0) + 46, view.Y(m.Hmax), { color: c.primary })
    }
    readout(ctx, c, [['t', time, 's'], ['y_t', m.yt(time), 'm'], ['y_b', m.yb(time), 'm']], w - 150)
  },
  presets: [
    { id: 'stacked', data: { M: [590, 'g'], m: [57, 'g'], h: [1.2, 'm'] }, asked: ['Vg', 'H'] },
  ],
}

// ── Crash at an intersection ────────────────────────────────────────────────

const cross = {
  id: 'cross', group: 'twoDim',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    v1: V.speed('v_1', 'initialSpeed1'),
    v2: V.speed('v_2', 'initialSpeed2'),
    vf: V.speed('v_f', 'commonFinalSpeed'),
    th: V.angle('\\theta', 'finalAngle', 0, 90),
    Q: LOSS(),
  },
  order: ['m1', 'm2', 'v1', 'v2', 'vf', 'th', 'Q'],
  eqs: [
    eq('x1', 'm1*v1 = m1*vf*cos(th) + m2*vf*cos(th)', { label: '(x)', tex: 'm_1 v_1 = (m_1 + m_2)\\,v_f\\cos\\theta', note: 'px' }),
    eq('y1', 'm2*v2 = m1*vf*sin(th) + m2*vf*sin(th)', { label: '(y)', tex: 'm_2 v_2 = (m_1 + m_2)\\,v_f\\sin\\theta', note: 'py' }),
    eq('tn', 'm1*v1*tan(th) = m2*v2', { label: '(y/x)', tex: '\\tan\\theta = \\frac{m_2 v_2}{m_1 v_1}', note: 'divide' }),
    eq('qe', '1/2*m1*v1^2 + 1/2*m2*v2^2 = 1/2*m1*vf^2 + 1/2*m2*vf^2 + Q', { label: '(E)', tex: '\\tfrac12 m_1 v_1^2 + \\tfrac12 m_2 v_2^2 = \\tfrac12 (m_1 + m_2)\\,v_f^2 + Q', note: 'losses' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantCross', 'Momentum is conserved along each axis'),
    tag: 'p_x, p_y',
    eqs: [
      '\\Sigma p_{xi} = \\Sigma p_{xf},\\qquad \\Sigma p_{yi} = \\Sigma p_{yf}',
      `\\Sigma p_{xi} = m_1 v_1 = ${num(v.m1 * v.v1)}\\,${KGMS},\\qquad \\Sigma p_{yi} = m_2 v_2 = ${num(v.m2 * v.v2)}\\,${KGMS}`,
      `v_f = \\frac{\\sqrt{(m_1 v_1)^2 + (m_2 v_2)^2}}{m_1 + m_2} = ${num(v.vf)}\\,\\text{m/s}`,
    ],
    note: tk('variantCrossNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm1', 'm2', 'v1', 'v2', 'vf', 'th')) return null
    const tc = 1.2
    const pos1 = tt => (tt < tc ? [v.v1 * (tt - tc), 0] : [v.vf * Math.cos(v.th) * (tt - tc), v.vf * Math.sin(v.th) * (tt - tc)])
    const pos2 = tt => (tt < tc ? [0, v.v2 * (tt - tc)] : pos1(tt))
    const M = v.m1 + v.m2
    return {
      ...v, tc, duration: 2.4, pos1, pos2,
      p1x: tt => (tt < tc ? v.m1 * v.v1 : v.m1 * v.vf * Math.cos(v.th)),
      p2x: tt => (tt < tc ? 0 : v.m2 * v.vf * Math.cos(v.th)),
      p1y: tt => (tt < tc ? 0 : v.m1 * v.vf * Math.sin(v.th)),
      p2y: tt => (tt < tc ? v.m2 * v.v2 : v.m2 * v.vf * Math.sin(v.th)),
      ptx: () => M * v.vf * Math.cos(v.th),
      pty: () => M * v.vf * Math.sin(v.th),
    }
  },
  plots: (m, page, tk) => [
    { id: 'px', title: tk('plotPx2', 'Momentum along x'), note: tk('plotPx2Note', ''), cfg: { xLabel: 't (s)', yLabel: 'pₓ (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1x, color: 'primary', jumps: true }, { fn: m.p2x, color: 'second', jumps: true }, { fn: m.ptx, color: 'third', dash: [6, 4] }] } },
    { id: 'py', title: tk('plotPy2', 'Momentum along y'), note: tk('plotPy2Note', ''), cfg: { xLabel: 't (s)', yLabel: 'p_y (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1y, color: 'primary', jumps: true }, { fn: m.p2y, color: 'second', jumps: true }, { fn: m.pty, color: 'third', dash: [6, 4] }] } },
  ],
  events(m, page, tk) {
    const Ki = 0.5 * m.m1 * m.v1 ** 2 + 0.5 * m.m2 * m.v2 ** 2
    const Kf = 0.5 * (m.m1 + m.m2) * m.vf ** 2
    return [{
      title: tk('evCrash', 'The crash'), t: m.tc,
      lines: [
        `\\theta = \\arctan\\frac{${num(m.m2 * m.v2)}}{${num(m.m1 * m.v1)}} = ${num(m.th / RAD)}^\\circ`,
        `v_f = ${num(m.vf)}\\,\\text{m/s}`,
        `Q = K_i - K_f = ${num(Ki)} - ${num(Kf)} = ${num(Ki - Kf)}\\,\\text{J}\\;(${num(100 * (Ki - Kf) / Ki)}\\,\\%)`,
      ],
    }]
  },
  legend: tk => [
    { color: 'primary', label: tk('legendCar1', 'car (east)') },
    { color: 'second', label: tk('legendCar2', 'van (north)') },
    { color: 'third', label: tk('legendTotal', 'total momentum') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const T = m.duration
    const reach = Math.max(m.v1 * m.tc, m.v2 * m.tc, m.vf * (T - m.tc))
    const view = new View(w, h, [-reach * 1.05, reach * 0.9, -reach * 1.05, reach * 0.9], 30)
    const X = x => view.X(x)
    const Y = y => view.Y(y)
    const road = 0.12 * reach * view.s
    ctx.save()
    ctx.fillStyle = c.grid
    ctx.fillRect(0, Y(0) - road / 2, w, road)
    ctx.fillRect(X(0) - road / 2, 0, road, h)
    ctx.restore()
    const [x1, y1] = m.pos1(time)
    const [x2, y2] = m.pos2(time)
    if (time < m.tc) {
      box(ctx, X(x1), Y(y1), 34, 18, 0, { fill: c.primary, stroke: c.primary })
      box(ctx, X(x2), Y(y2), 34, 18, Math.PI / 2, { fill: c.second, stroke: c.second })
    } else {
      box(ctx, X(x1) - 8 * Math.cos(m.th), Y(y1) + 8 * Math.sin(m.th), 34, 18, m.th, { fill: c.primary, stroke: c.primary })
      box(ctx, X(x2) + 8 * Math.cos(m.th), Y(y2) - 8 * Math.sin(m.th), 34, 18, m.th + 0.5, { fill: c.second, stroke: c.second })
    }
    const px = m.m1 * m.v1
    const py = m.m2 * m.v2
    const s = Math.min(90, w * 0.2) / Math.max(px, py, 1e-9)
    const ox = w - 30 - px * s
    const oy = h - 24
    arrow(ctx, ox, oy, ox + px * s, oy, { color: c.primary, width: 2.2 })
    arrow(ctx, ox + px * s, oy, ox + px * s, oy - py * s, { color: c.second, width: 2.2 })
    arrow(ctx, ox, oy, ox + px * s, oy - py * s, { color: c.third, width: 2.6 })
    mathLabel(ctx, 'p_1', ox + px * s / 2, oy + 10, { color: c.primary, align: 'center', size: 12 })
    mathLabel(ctx, 'p_2', ox + px * s + 6, oy - py * s / 2, { color: c.second, size: 12 })
    mathLabel(ctx, 'p_f', ox + px * s / 2 - 10, oy - py * s / 2 - 8, { color: c.third, size: 12, align: 'right' })
    readout(ctx, c, [['t', time, 's']])
  },
  presets: [
    { id: 'intersection', data: { m1: [1500, 'kg'], m2: [2500, 'kg'], v1: [25, 'm/s'], v2: [20, 'm/s'] }, asked: ['vf', 'th', 'Q'] },
  ],
}

// ── Oblique collision ───────────────────────────────────────────────────────

const oblique = {
  id: 'oblique', group: 'twoDim',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    v1: V.speed('v_{1i}', 'initialSpeed1'),
    th: V.angle('\\theta', 'deflection1', 0, 180),
    v1f: { ...V.speed('v_{1f}', 'finalSpeed1'), nonzero: true },
    ph: V.angle('\\phi', 'deflection2', 0, 90),
    v2f: V.speed('v_{2f}', 'finalSpeed2'),
    Q: LOSS(),
  },
  order: ['m1', 'm2', 'v1', 'th', 'v1f', 'ph', 'v2f', 'Q'],
  conds: [{
    id: 'elastic', lock: { Q: 0 },
    eqs: [eq('o5', 'm1*v1f^2 + m2*v1f^2 - 2*m1*v1*cos(th)*v1f + m1*v1^2 - m2*v1^2 = 0', { label: '(\\ast)', tex: '(m_1 + m_2)\\,v_{1f}^2 - 2 m_1 v_{1i}\\cos\\theta\\,v_{1f} + (m_1 - m_2)\\,v_{1i}^2 = 0', note: 'elasticV1f', fallback: true })],
  }],
  eqs: [
    eq('o1', 'm1*v1 = m1*v1f*cos(th) + m2*v2f*cos(ph)', { label: '(x)', tex: 'm_1 v_{1i} = m_1 v_{1f}\\cos\\theta + m_2 v_{2f}\\cos\\phi', note: 'px' }),
    eq('o2', '0 = m1*v1f*sin(th) - m2*v2f*sin(ph)', { label: '(y)', tex: '0 = m_1 v_{1f}\\sin\\theta - m_2 v_{2f}\\sin\\phi', note: 'py' }),
    eq('o3', '1/2*m1*v1^2 = 1/2*m1*v1f^2 + 1/2*m2*v2f^2 + Q', { label: '(E)', tex: '\\tfrac12 m_1 v_{1i}^2 = \\tfrac12 m_1 v_{1f}^2 + \\tfrac12 m_2 v_{2f}^2 + Q', note: 'losses' }),
    eq('o4', 'v1*tan(ph) - v1f*cos(th)*tan(ph) = v1f*sin(th)', { label: '(\\phi)', tex: '\\tan\\phi = \\frac{v_{1f}\\sin\\theta}{v_{1i} - v_{1f}\\cos\\theta}', note: 'tanPhi', fallback: true }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantOblique', 'Glancing collision with the target at rest'),
    tag: 'p_x, p_y, E',
    eqs: [
      'm_1 v_{1i} = m_1 v_{1f}\\cos\\theta + m_2 v_{2f}\\cos\\phi',
      '0 = m_1 v_{1f}\\sin\\theta - m_2 v_{2f}\\sin\\phi',
      '\\tfrac12 m_1 v_{1i}^2 = \\tfrac12 m_1 v_{1f}^2 + \\tfrac12 m_2 v_{2f}^2 + Q',
      ...(has(v, 'th', 'ph') ? [`\\theta + \\phi = ${num((v.th + v.ph) / RAD)}^\\circ`] : []),
    ],
    note: tk('variantObliqueNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm1', 'm2', 'v1', 'th', 'v1f', 'ph', 'v2f')) return null
    const tc = 1.2
    return {
      ...v, tc, duration: 2.6,
      pos1: tt => (tt < tc ? [v.v1 * (tt - tc), 0] : [v.v1f * Math.cos(v.th) * (tt - tc), v.v1f * Math.sin(v.th) * (tt - tc)]),
      pos2: tt => (tt < tc ? [0, 0] : [v.v2f * Math.cos(v.ph) * (tt - tc), -v.v2f * Math.sin(v.ph) * (tt - tc)]),
      p1x: tt => (tt < tc ? v.m1 * v.v1 : v.m1 * v.v1f * Math.cos(v.th)),
      p2x: tt => (tt < tc ? 0 : v.m2 * v.v2f * Math.cos(v.ph)),
      p1y: tt => (tt < tc ? 0 : v.m1 * v.v1f * Math.sin(v.th)),
      p2y: tt => (tt < tc ? 0 : -v.m2 * v.v2f * Math.sin(v.ph)),
      K: tt => (tt < tc ? 0.5 * v.m1 * v.v1 ** 2 : 0.5 * v.m1 * v.v1f ** 2 + 0.5 * v.m2 * v.v2f ** 2),
    }
  },
  plots: (m, page, tk) => [
    { id: 'px', title: tk('plotPx2', 'Momentum along x'), note: tk('plotPx2Note', ''), cfg: { xLabel: 't (s)', yLabel: 'pₓ (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1x, color: 'primary', jumps: true }, { fn: m.p2x, color: 'second', jumps: true }, { fn: tt => m.p1x(tt) + m.p2x(tt), color: 'third', dash: [6, 4] }] } },
    { id: 'py', title: tk('plotPy2', 'Momentum along y'), note: tk('plotPy2Note', ''), cfg: { xLabel: 't (s)', yLabel: 'p_y (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1y, color: 'primary', jumps: true }, { fn: m.p2y, color: 'second', jumps: true }, { fn: tt => m.p1y(tt) + m.p2y(tt), color: 'third', dash: [6, 4] }] } },
  ],
  events(m, page, tk) {
    const Ki = 0.5 * m.m1 * m.v1 ** 2
    const Kf = 0.5 * m.m1 * m.v1f ** 2 + 0.5 * m.m2 * m.v2f ** 2
    return [{
      title: tk('evGlance', 'The collision'), t: m.tc,
      lines: [
        `p_x:\\; ${num(m.m1 * m.v1)} = ${num(m.m1 * m.v1f * Math.cos(m.th) + m.m2 * m.v2f * Math.cos(m.ph))}\\,${KGMS}`,
        `p_y:\\; 0 = ${num(m.m1 * m.v1f * Math.sin(m.th) - m.m2 * m.v2f * Math.sin(m.ph))}\\,${KGMS}`,
        `K_i = ${num(Ki)}\\,\\text{J},\\quad K_f = ${num(Kf)}\\,\\text{J},\\quad Q = ${num(Ki - Kf)}\\,\\text{J}`,
        `\\theta + \\phi = ${num((m.th + m.ph) / RAD)}^\\circ`,
      ],
    }]
  },
  legend: tk => [
    { color: 'primary', label: tk('legendBody1', 'body 1') },
    { color: 'second', label: tk('legendBody2', 'body 2') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const T = m.duration
    const reach = Math.max(m.v1 * m.tc, m.v1f * (T - m.tc), m.v2f * (T - m.tc), 1e-6)
    const view = new View(w, h, [-reach * 1.05, reach, -reach * 0.8, reach * 0.8], 30)
    const X = x => view.X(x)
    const Y = y => view.Y(y)
    const mMax = Math.max(m.m1, m.m2)
    const r1 = radiusFor(m.m1, mMax)
    const r2 = radiusFor(m.m2, mMax)
    // At the contact the line of centres points along the final velocity of
    // body 2, so body 1 travels on a line shifted by (r1 + r2) from it.
    const ox = -(r1 + r2) * Math.cos(m.ph)
    const oy = -(r1 + r2) * Math.sin(m.ph)
    ctx.save()
    ctx.setLineDash([4, 5])
    ctx.strokeStyle = c.muted
    ctx.beginPath(); ctx.moveTo(X(-reach) + ox, Y(0) + oy); ctx.lineTo(X(reach), Y(0) + oy); ctx.stroke()
    ctx.restore()
    const [x1, y1] = m.pos1(time)
    const [x2, y2] = m.pos2(time)
    const c1x = X(x1) + ox
    const c1y = Y(y1) + oy
    puck(ctx, c1x, c1y, r1, c.primary, 'm_1', c)
    puck(ctx, X(x2), Y(y2), r2, c.second, 'm_2', c)
    const vmax = Math.max(m.v1, m.v1f, m.v2f, 1e-9)
    if (time < m.tc) polarArrow(ctx, c1x, c1y, 0, 60 * m.v1 / vmax, c.primary, 'v_{1i}')
    else {
      polarArrow(ctx, c1x, c1y, m.th, 60 * m.v1f / vmax, c.primary, 'v_{1f}')
      polarArrow(ctx, X(x2), Y(y2), -m.ph, 60 * m.v2f / vmax, c.second, 'v_{2f}')
    }
    readout(ctx, c, [['t', time, 's'], ['K', m.K(time), 'J']])
  },
  presets: [
    { id: 'pucks', data: { m1: [0.2, 'kg'], m2: [0.2, 'kg'], v1: [5, 'm/s'], th: [37, 'deg'] }, condition: 'elastic', asked: ['v1f', 'ph', 'v2f'] },
    { id: 'unequal', data: { m1: [0.3, 'kg'], m2: [0.5, 'kg'], v1: [4, 'm/s'], th: [40, 'deg'] }, condition: 'elastic', asked: ['v1f', 'v2f', 'ph'] },
    { id: 'billiard2d', data: { m1: [0.17, 'kg'], m2: [0.17, 'kg'], v1: [3, 'm/s'], th: [30, 'deg'], v1f: [2.2, 'm/s'] }, asked: ['ph', 'v2f', 'Q'] },
  ],
}

const topic = makeSetupTopic({ key: 'collisions', setups: [inelastic, elastic, ballistic, table, stacked, cross, oblique] })

export default {
  main() {
    new TopicPage(topic).main()
  },
}
