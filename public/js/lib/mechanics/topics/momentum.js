// Linear momentum and impulse: p = mv, the impulse–momentum theorem (a crash
// test, a bat hitting a ball), the conservation of the total momentum when two
// bodies push each other apart, and a block sliding down a wedge that is free
// to recoil on a frictionless floor.

import { tex } from '../core.js'
import { eq } from '../algebra.js'
import { TopicPage } from '../topicPage.js'
import { makeSetupTopic, V, num, has } from '../setups.js'
import { View, arrow, mathLabel, readout, text } from '../draw.js'
import { box, bars, hArrow, radiusFor } from '../bodies.js'

const MOM = (sym, name, optional = false) => V.of('momentum', sym, name, optional)
const NS = '\\text{N}\\cdot\\text{s}'
const KGMS = '\\text{kg}\\cdot\\text{m/s}'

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

function floor(ctx, w, y, c) {
  ctx.save()
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(w - 8, y); ctx.stroke()
  ctx.restore()
}

function wall(ctx, x, top, bottom, side, c) {
  ctx.save()
  ctx.fillStyle = c.grid
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1.4
  const x0 = side < 0 ? x - 16 : x
  ctx.fillRect(x0, top, 16, bottom - top)
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke()
  for (let y = top + 6; y < bottom; y += 9) {
    ctx.beginPath(); ctx.moveTo(x0, y + 6); ctx.lineTo(x0 + 16, y); ctx.stroke()
  }
  ctx.restore()
}

// ── Impulse ─────────────────────────────────────────────────────────────────

const impulse = {
  id: 'impulse', group: 'impulse',
  vars: {
    m: V.mass('m'),
    v0: V.vel('v_i', 'initialVelocity'),
    v: V.vel('v_f', 'finalVelocity'),
    dt: V.time('\\Delta t', 'contactTime', true),
    p0: MOM('p_i', 'initialMomentum', true),
    p: MOM('p_f', 'finalMomentum', true),
    I: MOM('I', 'impulse'),
    F: V.of('force', '\\bar F', 'avgForce', true),
  },
  order: ['m', 'v0', 'v', 'dt', 'p0', 'p', 'I', 'F'],
  eqs: [
    eq('i1', 'p0 = m*v0', { label: '(p_i)', note: 'defP' }),
    eq('i2', 'p = m*v', { label: '(p_f)', note: 'defP' }),
    eq('i3', 'I = p - p0', { label: '(\\Delta p)', tex: 'I = \\Delta p = p_f - p_i', note: 'theorem' }),
    eq('i4', 'I = F*dt', { label: '(I)', tex: 'I = \\bar F\\,\\Delta t', note: 'avgForce' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantImpulse', 'Impulse–momentum theorem'),
    tag: 'Δp = I',
    eqs: [
      '\\Sigma\\vec F = \\frac{d\\vec p}{dt} \\;\\Rightarrow\\; d\\vec p = \\Sigma\\vec F\\,dt',
      '\\Delta\\vec p = \\vec p_f - \\vec p_i = \\int_{t_i}^{t_f}\\Sigma\\vec F\\,dt = \\vec I',
      `I = m\\,(v_f - v_i) = (${num(v.m)})\\,(${num(v.v)} - (${num(v.v0)})) = ${num(v.I)}\\,${NS}`,
      ...(has(v, 'F') ? [`\\bar F = \\frac{I}{\\Delta t} = ${num(v.F)}\\,\\text{N}`] : []),
    ],
    note: tk('variantImpulseNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm', 'v0', 'v')) return null
    const known = Number.isFinite(v.dt) && v.dt > 0
    const D = known ? v.dt : 0.1
    const tc = 2 * D
    const a = (v.v - v.v0) / D
    const vel = tt => (tt < tc ? v.v0 : tt < tc + D ? v.v0 + a * (tt - tc) : v.v)
    const xEnd = v.v0 * D + 0.5 * a * D * D
    const x = tt => (tt < tc ? v.v0 * (tt - tc) : tt < tc + D ? v.v0 * (tt - tc) + 0.5 * a * (tt - tc) ** 2 : xEnd + v.v * (tt - tc - D))
    const bounce = v.v0 !== 0 && (v.v0 * v.v < 0 || v.v === 0)
    let xTurn = xEnd
    if (bounce && v.v !== 0) { const ts = -v.v0 / a; xTurn = v.v0 * ts + 0.5 * a * ts * ts }
    return {
      ...v, D, known, tc, a, bounce, xTurn, duration: 5 * D, vel, x,
      p: tt => v.m * vel(tt),
      F: tt => (tt >= tc && tt <= tc + D ? v.m * a : 0),
    }
  },
  plots: (m, page, tk) => [
    {
      id: 'p', title: tk('plotP', 'Momentum \\(p(t)\\)'),
      note: m.known ? tk('plotPNote', '') : tk('plotSchematic', ''),
      cfg: { xLabel: 't (s)', yLabel: 'p (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p, color: 'primary' }] },
    },
    {
      id: 'F', title: tk('plotF', 'Force \\(F(t)\\)'),
      note: tk('plotFNote', ''),
      cfg: { xLabel: 't (s)', yLabel: 'F (N)', yUnit: 'N', series: [{ fn: m.F, color: 'third', jumps: true }], areas: [{ fn: m.F }] },
    },
  ],
  events(m, page, tk) {
    const I = m.m * (m.v - m.v0)
    const dK = 0.5 * m.m * (m.v * m.v - m.v0 * m.v0)
    const lines = [`I = \\Delta p = m\\,(v_f - v_i) = ${num(I)}\\,${NS}`]
    if (m.known) {
      const F = I / m.D
      lines.push(`\\bar F = \\frac{I}{\\Delta t} = ${num(F)}\\,\\text{N}`)
      lines.push(`\\frac{|\\bar F|}{m g} = ${num(Math.abs(F) / (m.m * page.g))}`)
    }
    lines.push(`\\Delta K = \\tfrac12 m v_f^2 - \\tfrac12 m v_i^2 = ${num(dK)}\\,\\text{J}`)
    return [{ title: tk('evContact', 'During the contact'), t: m.tc, cond: tk('evContactCond', ''), lines }]
  },
  legend: tk => [
    { color: 'primary', label: tex('\\vec v') + ' ' + tk('legendV', 'velocity') },
    { color: 'third', label: tex('\\bar{\\vec F}') + ' ' + tk('legendF', 'average force of the contact') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const bw = 46
    const bh = 28
    const [lo, hi] = sampleRange([m.x], m.duration)
    const view = View.strip(w, h, Math.min(lo, m.xTurn) - 0.05 * (hi - lo), Math.max(hi, m.xTurn) + 0.05 * (hi - lo), 0.6, 26 + bw)
    const base = view.oy + bh / 2
    floor(ctx, w, base, c)
    if (m.bounce) {
      const side = Math.sign(m.v0)
      wall(ctx, view.X(m.xTurn) + side * bw / 2, base - 70, base, side, c)
    }
    const bx = view.X(m.x(time))
    const vel = m.vel(time)
    const inContact = time >= m.tc && time <= m.tc + m.D
    box(ctx, bx, view.oy, bw, bh, 0, { fill: c.soft, stroke: c.primary, label: 'm' })
    const vmax = Math.max(Math.abs(m.v0), Math.abs(m.v), 1e-9)
    hArrow(ctx, bx, view.oy - bh / 2 - 16, vel, vmax, 70, c.primary, 'v')
    if (inContact && Math.abs(m.a) > 1e-12) {
      const s = Math.sign(m.a)
      arrow(ctx, bx - s * 6, view.oy + 2, bx + s * 56, view.oy + 2, { color: c.third, width: 3 })
      mathLabel(ctx, 'F', bx + s * 64, view.oy + 2, { color: c.third, align: s > 0 ? 'left' : 'right' })
    }
    readout(ctx, c, [['t', time, 's'], ['v', vel, 'm/s'], ['p', m.p(time), 'kg·m/s']])
    bars(ctx, c, {
      x: 12, y: h - 40, w: Math.min(260, w * 0.5), unit: 'kg·m/s', max: vmax * m.m,
      items: [{ label: 'p', value: m.p(time), color: 'primary' }],
    })
    if (!m.known) text(ctx, tk('noDt', 'Δt not given: schematic timing'), w - 12, h - 12, { color: c.muted, size: 11.5, align: 'right' })
  },
  presets: [
    { id: 'crash', data: { m: [1500, 'kg'], v0: [-15, 'm/s'], v: [2.6, 'm/s'], dt: [0.15, 's'] }, asked: ['I', 'F'] },
    { id: 'bat', data: { m: [145, 'g'], v0: [-40, 'm/s'], v: [50, 'm/s'], dt: [1.5, 'ms'] }, asked: ['I', 'F'] },
    { id: 'egg', data: { m: [60, 'g'], v0: [-4, 'm/s'], v: [0, 'm/s'], dt: [0.2, 's'] }, asked: ['F'] },
    { id: 'push', data: { m: [2, 'kg'], v0: [0, 'm/s'], F: [30, 'N'], dt: [0.4, 's'] }, asked: ['v'] },
  ],
}

// ── Two bodies that push apart ──────────────────────────────────────────────

const recoil = {
  id: 'recoil', group: 'conservation',
  vars: {
    m1: V.mass('m_1', 'mass1'),
    m2: V.mass('m_2', 'mass2'),
    V: V.vel('V', 'commonVelocity'),
    v1: V.vel('v_1', 'finalVelocity1'),
    v2: V.vel('v_2', 'finalVelocity2'),
    E: V.of('energy', 'E', 'releasedEnergy', true),
  },
  order: ['m1', 'm2', 'V', 'v1', 'v2', 'E'],
  conds: [{ id: 'rest', lock: { V: 0 } }],
  eqs: [
    eq('r1', 'm1*V + m2*V = m1*v1 + m2*v2', { label: '(P)', tex: '(m_1 + m_2)\\,V = m_1 v_1 + m_2 v_2', note: 'conservation' }),
    eq('r2', 'E = 1/2*m1*v1^2 + 1/2*m2*v2^2 - 1/2*m1*V^2 - 1/2*m2*V^2', { label: '(E)', tex: 'E = \\tfrac12 m_1 v_1^2 + \\tfrac12 m_2 v_2^2 - \\tfrac12 (m_1 + m_2)\\,V^2', note: 'released' }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantConservation', 'Conservation of momentum'),
    tag: '\\vec p_i = \\vec p_f',
    eqs: [
      '\\vec F_{12} = -\\vec F_{21} \\;\\Rightarrow\\; \\frac{d}{dt}\\,(m_1\\vec v_1 + m_2\\vec v_2) = 0',
      '\\vec p_{1i} + \\vec p_{2i} = \\vec p_{1f} + \\vec p_{2f}',
      ...(v.V === 0 ? ['0 = m_1 v_1 + m_2 v_2 \\;\\Rightarrow\\; \\frac{v_1}{v_2} = -\\frac{m_2}{m_1}'] : []),
      `p = ${num((v.m1 + v.m2) * v.V)}\\,${KGMS}\\ \\text{${tk('beforeAfter', 'before and after')}}`,
    ],
    note: tk('variantConservationNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm1', 'm2', 'V', 'v1', 'v2')) return null
    const ts = 1
    const x1 = tt => (tt < ts ? v.V * tt : v.V * ts + v.v1 * (tt - ts))
    const x2 = tt => (tt < ts ? v.V * tt : v.V * ts + v.v2 * (tt - ts))
    const v1 = tt => (tt < ts ? v.V : v.v1)
    const v2 = tt => (tt < ts ? v.V : v.v2)
    return { ...v, ts, duration: 4, x1, x2, vel1: v1, vel2: v2, p1: tt => v.m1 * v1(tt), p2: tt => v.m2 * v2(tt), pt: tt => v.m1 * v1(tt) + v.m2 * v2(tt) }
  },
  plots: (m, page, tk) => [
    {
      id: 'x', title: tk('plotX2', 'Position of each body'),
      note: tk('plotX2Note', ''),
      cfg: { xLabel: 't (s)', yLabel: 'x (m)', yUnit: 'm', series: [{ fn: m.x1, color: 'primary' }, { fn: m.x2, color: 'second' }] },
    },
    {
      id: 'p', title: tk('plotP2', 'Momentum of each body and of the system'),
      note: tk('plotP2Note', ''),
      cfg: { xLabel: 't (s)', yLabel: 'p (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1, color: 'primary', jumps: true }, { fn: m.p2, color: 'second', jumps: true }, { fn: m.pt, color: 'third', dash: [6, 4] }] },
    },
  ],
  events(m, page, tk) {
    const pi = (m.m1 + m.m2) * m.V
    const pf = m.m1 * m.v1 + m.m2 * m.v2
    const E = 0.5 * m.m1 * m.v1 ** 2 + 0.5 * m.m2 * m.v2 ** 2 - 0.5 * (m.m1 + m.m2) * m.V ** 2
    return [{
      title: tk('evSeparate', 'They separate'), t: m.ts, cond: tk('evSeparateCond', ''),
      lines: [
        `p_i = (m_1 + m_2)\\,V = ${num(pi)}\\,${KGMS}`,
        `p_f = m_1 v_1 + m_2 v_2 = ${num(m.m1 * m.v1)} + (${num(m.m2 * m.v2)}) = ${num(pf)}\\,${KGMS}`,
        `E = \\Delta K = ${num(E)}\\,\\text{J}`,
      ],
    }]
  },
  legend: tk => [
    { color: 'primary', label: tk('legendBody1', 'body 1') },
    { color: 'second', label: tk('legendBody2', 'body 2') },
    { color: 'third', label: tk('legendTotal', 'total momentum') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const mMax = Math.max(m.m1, m.m2)
    const w1 = 2 * radiusFor(m.m1, mMax, 12, 26)
    const w2 = 2 * radiusFor(m.m2, mMax, 12, 26)
    const [lo, hi] = sampleRange([m.x1, m.x2], m.duration)
    const view = View.strip(w, h, lo, hi, 0.5, 30 + Math.max(w1, w2))
    const y = view.oy
    floor(ctx, w, y + 18, c)
    const p1x = view.X(m.x1(time)) - w1 / 2
    const p2x = view.X(m.x2(time)) + w2 / 2
    box(ctx, p1x, y + 18 - w1 * 0.35, w1, w1 * 0.7, 0, { fill: c.soft, stroke: c.primary, label: 'm_1' })
    box(ctx, p2x, y + 18 - w2 * 0.35, w2, w2 * 0.7, 0, { fill: c.soft, stroke: c.second, label: 'm_2' })
    if (Math.abs(time - m.ts) < 0.12) {
      ctx.save()
      ctx.strokeStyle = c.third
      ctx.lineWidth = 2
      const cx = (p1x + w1 / 2 + p2x - w2 / 2) / 2
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        ctx.beginPath(); ctx.moveTo(cx + 6 * Math.cos(a), y - 4 + 6 * Math.sin(a)); ctx.lineTo(cx + 16 * Math.cos(a), y - 4 + 16 * Math.sin(a)); ctx.stroke()
      }
      ctx.restore()
    }
    const vmax = Math.max(Math.abs(m.V), Math.abs(m.v1), Math.abs(m.v2), 1e-9)
    hArrow(ctx, p1x, y - w1 * 0.7 - 6, m.vel1(time), vmax, 60, c.primary, 'v_1')
    hArrow(ctx, p2x, y - w2 * 0.7 - 6, m.vel2(time), vmax, 60, c.second, 'v_2')
    readout(ctx, c, [['t', time, 's'], ['p', m.pt(time), 'kg·m/s']])
    bars(ctx, c, {
      x: 12, y: h - 72, w: Math.min(300, w * 0.6), unit: 'kg·m/s',
      title: tk('barsP', 'momentum'),
      max: Math.max(Math.abs(m.m1 * m.v1), Math.abs(m.m2 * m.v2), Math.abs((m.m1 + m.m2) * m.V), 1e-9),
      items: [
        { label: 'p_1', value: m.p1(time), color: 'primary' },
        { label: 'p_2', value: m.p2(time), color: 'second' },
        { label: 'p', value: m.pt(time), color: 'third', total: true },
      ],
    })
  },
  presets: [
    { id: 'rifle', data: { m1: [3, 'kg'], m2: [5, 'g'], v2: [300, 'm/s'] }, condition: 'rest', asked: ['v1', 'E'] },
    { id: 'skaters', data: { m1: [60, 'kg'], m2: [80, 'kg'], v1: [-2, 'm/s'] }, condition: 'rest', asked: ['v2', 'E'] },
    { id: 'astronaut', data: { m1: [90, 'kg'], m2: [2, 'kg'], v2: [6, 'm/s'] }, condition: 'rest', asked: ['v1'] },
    { id: 'carts', data: { m1: [1, 'kg'], m2: [2, 'kg'], V: [1, 'm/s'], v1: [0, 'm/s'] }, asked: ['v2', 'E'] },
  ],
}

// ── Block on a recoiling wedge ──────────────────────────────────────────────

const wedge = {
  id: 'wedge', group: 'conservation', usesG: true,
  vars: {
    m1: V.mass('m_1', 'blockMass'),
    m2: V.mass('m_2', 'wedgeMass'),
    h: V.length('h', 'height'),
    v1: V.speed('v_1', 'blockVelocity'),
    v2: V.down('v_2', 'wedgeVelocity'),
  },
  order: ['m1', 'm2', 'h', 'v1', 'v2'],
  eqs: [
    eq('w1', 'm1*v1 + m2*v2 = 0', { label: '(P_x)', tex: 'p_{x,i} = 0 = m_1 v_1 + m_2 v_2', note: 'wedgeP' }),
    eq('w2', 'm1*g*h = 1/2*m1*v1^2 + 1/2*m2*v2^2', { label: '(E)', note: 'wedgeE' }),
    eq('w3', 'm1*v1^2 + m2*v1^2 = 2*m2*g*h', { label: '(\\ast)', tex: 'v_1^2 = \\frac{2\\,m_2\\,g\\,h}{m_1 + m_2}', note: 'wedgeCombined', fallback: true }),
  ],
  variant: (v, page, tk) => ({
    title: tk('variantWedge', 'Two conservation laws at once'),
    tag: 'p_x, E',
    eqs: [
      '\\vec P_i = (m_1 + m_2)\\,\\vec V_i = 0 = m_1\\vec v_1 + m_2\\vec v_2',
      'E_i = m_1 g h = \\tfrac12 m_1 v_1^2 + \\tfrac12 m_2 v_2^2 = E_f',
      `v_2 = -\\frac{m_1}{m_2}\\,v_1 = ${num(v.v2)}\\,\\text{m/s},\\qquad h = ${num(v.h)}\\,\\text{m}`,
    ],
    note: tk('variantWedgeNote', ''),
  }),
  motion(v) {
    if (!has(v, 'm1', 'm2', 'h', 'v1', 'v2') || !(v.v1 > 0) || !(v.h > 0)) return null
    const Lw = 1.4 * v.h
    const vrel = v.v1 - v.v2
    const Td = 2 * Lw / vrel
    const post = Math.max(0.5, Td * 0.8)
    const k = v.m1 / (v.m1 + v.m2)
    const xr = tt => (tt <= Td ? Lw * (tt / Td) ** 2 : Lw + vrel * (tt - Td))
    const vr = tt => (tt <= Td ? vrel * tt / Td : vrel)
    const x2 = tt => -k * xr(tt)
    const x1 = tt => x2(tt) + xr(tt)
    const vel2 = tt => -k * vr(tt)
    const vel1 = tt => vel2(tt) + vr(tt)
    const y1 = tt => (tt <= Td ? v.h * (1 + Math.cos(Math.PI * xr(tt) / Lw)) / 2 : 0)
    return {
      ...v, Lw, Td, duration: Td + post, x1, x2, y1, vel1, vel2,
      p1: tt => v.m1 * vel1(tt), p2: tt => v.m2 * vel2(tt), pt: tt => v.m1 * vel1(tt) + v.m2 * vel2(tt),
    }
  },
  plots: (m, page, tk) => [{
    id: 'px', title: tk('plotPx', 'Horizontal momentum'),
    note: tk('plotPxNote', ''),
    cfg: { xLabel: 't (s)', yLabel: 'pₓ (kg·m/s)', yUnit: 'kg·m/s', series: [{ fn: m.p1, color: 'primary' }, { fn: m.p2, color: 'second' }, { fn: m.pt, color: 'third', dash: [6, 4] }] },
  }],
  events(m, page, tk) {
    const g = page.g
    return [{
      title: tk('evFloor', 'The block reaches the floor'), t: m.Td,
      lines: [
        `m_1 v_1 + m_2 v_2 = ${num(m.m1 * m.v1)} + (${num(m.m2 * m.v2)}) = ${num(m.m1 * m.v1 + m.m2 * m.v2)}\\,${KGMS}`,
        `\\tfrac12 m_1 v_1^2 + \\tfrac12 m_2 v_2^2 = ${num(0.5 * m.m1 * m.v1 ** 2 + 0.5 * m.m2 * m.v2 ** 2)}\\,\\text{J} = m_1 g h = ${num(m.m1 * g * m.h)}\\,\\text{J}`,
      ],
    }]
  },
  legend: tk => [
    { color: 'primary', label: tk('legendBlock', 'block') },
    { color: 'second', label: tk('legendWedge', 'wedge') },
    { color: 'third', label: tk('legendTotal', 'total momentum') },
  ],
  draw(ctx, w, h, m, time, c, tk) {
    const T = m.duration
    const xs = [m.x2(T) - 0.35 * m.h, m.x2(0) - 0.35 * m.h, m.x1(T) + 0.2 * m.h, m.x2(0) + m.Lw]
    const view = new View(w, h, [Math.min(...xs), Math.max(...xs), -0.08 * m.h, 1.3 * m.h], { l: 24, r: 24, t: 70, b: 52 })
    const X = x => view.X(x)
    const Y = y => view.Y(y)
    floor(ctx, w, Y(0), c)
    const x2 = m.x2(time)
    ctx.save()
    ctx.fillStyle = c.soft
    ctx.strokeStyle = c.second
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(X(x2 - 0.35 * m.h), Y(0))
    ctx.lineTo(X(x2 - 0.35 * m.h), Y(m.h))
    ctx.lineTo(X(x2), Y(m.h))
    for (let i = 1; i <= 40; i++) {
      const xr = m.Lw * i / 40
      ctx.lineTo(X(x2 + xr), Y(m.h * (1 + Math.cos(Math.PI * xr / m.Lw)) / 2))
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    mathLabel(ctx, 'm_2', X(x2 - 0.1 * m.h), Y(0.45 * m.h), { color: c.second, align: 'center' })
    const bs = 18
    box(ctx, X(m.x1(time)), Y(m.y1(time)) - bs / 2, bs, bs, 0, { fill: c.primary, stroke: c.primary })
    const vmax = Math.max(Math.abs(m.v1), Math.abs(m.v2), 1e-9)
    hArrow(ctx, X(m.x1(time)), Y(m.y1(time)) - bs - 10, m.vel1(time), vmax, 60, c.primary, 'v_1')
    hArrow(ctx, X(x2 - 0.1 * m.h), Y(m.h) - 14, m.vel2(time), vmax, 60, c.second, 'v_2')
    readout(ctx, c, [['t', time, 's'], ['p_x', m.pt(time), 'kg·m/s']])
    bars(ctx, c, {
      x: 12, y: h - 58, w: Math.min(280, w * 0.55), unit: 'kg·m/s',
      max: Math.max(m.m1 * m.v1, 1e-9),
      items: [
        { label: 'p_1', value: m.p1(time), color: 'primary' },
        { label: 'p_2', value: m.p2(time), color: 'second' },
      ],
    })
  },
  presets: [
    { id: 'wedge', data: { m1: [0.5, 'kg'], m2: [3, 'kg'], v1: [4, 'm/s'] }, asked: ['v2', 'h'] },
    { id: 'wedgeH', data: { m1: [1, 'kg'], m2: [4, 'kg'], h: [0.8, 'm'] }, asked: ['v1', 'v2'] },
  ],
}

const topic = makeSetupTopic({ key: 'momentum', setups: [impulse, recoil, wedge] })

export default {
  main() {
    new TopicPage(topic).main()
  },
}
