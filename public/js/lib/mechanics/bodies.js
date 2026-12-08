// Drawing helpers for the momentum, collision, centre-of-mass and rotation
// scenes: pucks, rotated boxes, wheels with spokes, the centre-of-mass mark and
// signed bars that compare the momentum (or energy) of several bodies.

import { fmt, UI_FONT } from './core.js'
import { arrow, mathLabel, text } from './draw.js'

// Radius in pixels that grows with the cube root of the mass.
export function radiusFor(m, mMax, lo = 10, hi = 24) {
  if (!(m > 0) || !(mMax > 0)) return (lo + hi) / 2
  return lo + (hi - lo) * Math.cbrt(Math.min(1, m / mMax))
}

export function puck(ctx, x, y, r, color, label, c) {
  ctx.save()
  ctx.fillStyle = color
  ctx.strokeStyle = c.text
  ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.restore()
  if (label) mathLabel(ctx, label, x, y, { color: c.bg, size: Math.max(10, Math.min(15, r * 0.8)), align: 'center' })
}

// Box of pixel size w × h centred at (x, y), rotated by `angle` (radians,
// counter-clockwise on screen).
export function box(ctx, x, y, w, hh, angle, { fill, stroke, label = '', labelColor } = {}) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-angle)
  ctx.fillStyle = fill
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(-w / 2, -hh / 2, w, hh, 3)
  ctx.fill()
  ctx.stroke()
  if (label) mathLabel(ctx, label, 0, 0, { color: labelColor ?? stroke, size: Math.min(15, Math.max(10, hh * 0.45)), align: 'center' })
  ctx.restore()
}

export function wheel(ctx, x, y, r, angle, c, color, spokes = 4) {
  ctx.save()
  ctx.fillStyle = color
  ctx.strokeStyle = c.text
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = c.bg
  ctx.lineWidth = 1.6
  for (let i = 0; i < spokes; i++) {
    const a = angle + i * Math.PI * 2 / spokes
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.86 * Math.cos(a), y - r * 0.86 * Math.sin(a)); ctx.stroke()
  }
  ctx.fillStyle = c.text
  ctx.beginPath(); ctx.arc(x, y, Math.max(2, r * 0.12), 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

// The centre-of-mass symbol: a circle crossed by two diameters.
export function cmMark(ctx, x, y, c, r = 7, color = null) {
  ctx.save()
  ctx.strokeStyle = color ?? c.text
  ctx.fillStyle = c.bg
  ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke()
  ctx.restore()
}

// Horizontal arrow whose length is proportional to a signed value.
export function hArrow(ctx, x, y, value, vmax, len, color, label) {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-12 || !(vmax > 0)) return
  const L = Math.sign(value) * Math.max(10, Math.abs(value) / vmax * len)
  arrow(ctx, x, y, x + L, y, { color, width: 2.4 })
  if (label) mathLabel(ctx, label, x + L + Math.sign(L) * 6, y - 9, { color, size: 13, align: L > 0 ? 'left' : 'right' })
}

// Arrow from (x, y) along a direction (screen radians, y up) with a length in
// pixels.
export function polarArrow(ctx, x, y, angle, len, color, label, width = 2.4) {
  if (!(len > 1)) return
  const x2 = x + len * Math.cos(angle)
  const y2 = y - len * Math.sin(angle)
  arrow(ctx, x, y, x2, y2, { color, width })
  if (label) mathLabel(ctx, label, x2 + 8 * Math.cos(angle), y2 - 8 * Math.sin(angle) - 6, { color, size: 13, align: Math.cos(angle) >= 0 ? 'left' : 'right' })
}

// Signed bars: one row per item, sharing a scale so that their lengths can be
// compared; the total row (if any) is drawn last and dashed.
export function bars(ctx, c, { x, y, w, title, items, unit = '', max = null }) {
  const m = max ?? Math.max(1e-12, ...items.map(it => Math.abs(it.value ?? 0)))
  const labelW = 34
  const mid = x + labelW + (w - labelW) / 2
  const half = (w - labelW) / 2 - 4
  if (title) text(ctx, title, x, y, { color: c.muted, size: 11 })
  ctx.save()
  ctx.strokeStyle = c.muted
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(mid, y + 8); ctx.lineTo(mid, y + 10 + items.length * 15); ctx.stroke()
  ctx.restore()
  items.forEach((it, i) => {
    const yy = y + 16 + i * 15
    mathLabel(ctx, it.label, x, yy, { color: c[it.color] ?? it.color ?? c.text, size: 12 })
    const v = it.value
    if (!Number.isFinite(v)) return
    const len = Math.abs(v) / m * half
    ctx.save()
    ctx.fillStyle = c[it.color] ?? it.color ?? c.primary
    ctx.globalAlpha = it.total ? 0.45 : 0.85
    ctx.fillRect(v >= 0 ? mid : mid - len, yy - 5, len, 10)
    ctx.restore()
    ctx.save()
    ctx.font = `10.5px ${UI_FONT}`
    ctx.fillStyle = c.text
    ctx.textBaseline = 'middle'
    ctx.textAlign = v >= 0 ? 'left' : 'right'
    ctx.fillText(`${fmt(v, 3)} ${unit}`, v >= 0 ? mid + len + 4 : mid - len - 4, yy)
    ctx.restore()
  })
}

export const clamp01 = u => Math.max(0, Math.min(1, u))
