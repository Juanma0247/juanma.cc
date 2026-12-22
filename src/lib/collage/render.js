import { World as W } from './world.js'

const MS_PER_UNIT = 7
const CHIP = 'n:title'
const TICK_GAP = 0.5
const TICK_LEN = 0.6
const BRIDGE_SIDE = 0.26
const BRIDGE_CUT = 0.2
const BRIDGE_RAIL = 0.22
const BRIDGE_FLARE = 0.1
const r2 = n => Math.round(n * 100) / 100

// Each chunk is its own small <svg>, placed with the same CSS unit as the
// skeleton. Resizing never touches it, and an entering chunk can fade on the
// compositor without repainting the rest of the collage.
export function createRenderer(layer, overlay, library) {
  const symbols = library.vectors
    .map(v => `<symbol id="v-${v.id}" viewBox="0 0 ${v.w} ${v.h}" overflow="visible">${v.body}</symbol>`)
    .join('')
  overlay.insertAdjacentHTML('afterbegin', `<defs>${symbols}</defs><g class="cg-debug"></g>`)
  const gDebug = overlay.querySelector('.cg-debug')
  let lit = []
  const itemEls = new Map()

  // Two short ticks flank every entry into the chip (same as the skeleton's).
  function chipTicks([x, y], [nx, ny]) {
    const ox = Math.sign(nx - x)
    const oy = Math.sign(ny - y)
    return [-1, 1].map(k => `M${r2(x + k * TICK_GAP * Math.abs(oy))} ${r2(y + k * TICK_GAP * Math.abs(ox))}l${r2(ox * TICK_LEN)} ${r2(oy * TICK_LEN)}`).join('')
  }

  // A bridge, drawn like the map symbol: the traces underneath are cut, the
  // traces on top stay whole, and two rails with flared ends flank them.
  function bridgeSvg(b) {
    const h = b.axis === 'h'
    const P = (along, across) => (h ? `${r2(along)} ${r2(across)}` : `${r2(across)} ${r2(along)}`)
    const lo = b.a0 - BRIDGE_SIDE
    const hi = b.a1 + BRIDGE_SIDE
    const s0 = b.b0 - BRIDGE_CUT
    const s1 = b.b1 + BRIDGE_CUT
    const r0 = b.b0 - BRIDGE_RAIL
    const r1 = b.b1 + BRIDGE_RAIL
    const F = BRIDGE_FLARE
    const cut = h
      ? `<rect class="cg-bridge-cut" x="${r2(s0)}" y="${r2(lo)}" width="${r2(s1 - s0)}" height="${r2(hi - lo)}"/>`
      : `<rect class="cg-bridge-cut" x="${r2(lo)}" y="${r2(s0)}" width="${r2(hi - lo)}" height="${r2(s1 - s0)}"/>`
    let over = ''
    for (const l of b.lines) over += `<path class="cg-trace" d="M${P(s0, l.p)}L${P(s1, l.p)}" data-id="${l.id}"/>`
    const rails = `M${P(r0 - F, lo - F)}L${P(r0, lo)}L${P(r1, lo)}L${P(r1 + F, lo - F)}`
      + `M${P(r0 - F, hi + F)}L${P(r0, hi)}L${P(r1, hi)}L${P(r1 + F, hi + F)}`
    return `<g data-id="${b.lines[0].id}">${cut}${over}<path class="cg-rail" d="${rails}"/></g>`
  }

  function chunkSvg(chunk) {
    let traces = ''
    let pads = ''
    let items = ''
    let ticks = ''
    for (const t of chunk.traces) {
      let pts = t.pts
      let radii = t.r
      const [ax, ay] = pts[0]
      const [bx, by] = pts[pts.length - 1]
      if (Math.hypot(bx, by) < Math.hypot(ax, ay)) {
        pts = pts.slice().reverse()
        radii = radii.slice().reverse()
      }
      const { d } = W.fillet(pts, radii)
      traces += `<path class="cg-trace" d="${d}" data-id="${t.id}"/>`
      for (const [id, p, q] of [[t.a, t.pts[0], t.pts[1]], [t.b, t.pts[t.pts.length - 1], t.pts[t.pts.length - 2]]]) {
        if (id.startsWith('p:') || id.startsWith('j:')) continue
        if (id === CHIP) ticks += chipTicks(p, q)
        pads += `<circle class="cg-pad" cx="${r2(p[0])}" cy="${r2(p[1])}" r=".28" data-id="${t.id}"/>`
      }
    }
    for (const j of chunk.vias) {
      pads += `<circle class="cg-via" cx="${j.x}" cy="${j.y}" r=".42" data-id="${j.id}"/>`
    }
    if (ticks) pads += `<path class="cg-tick" d="${ticks}"/>`
    let bridges = ''
    for (const b of chunk.bridges || []) bridges += bridgeSvg(b)
    for (const it of chunk.items) {
      const flip = it.flip ? ` transform="matrix(-1 0 0 1 ${2 * it.x + it.w} 0)"` : ''
      items += `<use class="cg-item" href="#v-${it.v}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}"${flip} data-id="${it.id}" data-v="${it.v}"/>`
    }
    const x0 = chunk.cx * W.CHUNK
    const y0 = chunk.cy * W.CHUNK
    const near = Math.hypot(Math.max(0, x0, -(x0 + W.CHUNK)), Math.max(0, y0, -(y0 + W.CHUNK)))
    return `<svg class="cg-chunk" viewBox="${x0} ${y0} ${W.CHUNK} ${W.CHUNK}" data-chunk="${chunk.key}" aria-hidden="true" focusable="false"`
      + ` style="--x0:${x0};--y0:${y0};--cd:${Math.round(near * MS_PER_UNIT)}ms">`
      + `<g>${traces}</g><g>${bridges}</g><g>${pads}</g><g>${items}</g></svg>`
  }

  function apply({ added, removed }) {
    for (const id of [...removed.traces, ...removed.items, ...removed.vias]) {
      for (const el of layer.querySelectorAll(`[data-id="${id}"]`)) el.remove()
    }
    for (const id of removed.items) itemEls.delete(id)
    layer.insertAdjacentHTML('beforeend', chunkSvg(added))
    for (const el of layer.lastElementChild.querySelectorAll('.cg-item')) itemEls.set(el.dataset.id, el)
  }

  function highlight(edgeIds) {
    for (const el of lit) el.classList.remove('is-lit')
    lit = []
    if (!edgeIds) return
    for (const id of edgeIds) {
      for (const el of layer.querySelectorAll(`.cg-trace[data-id="${id}"]`)) {
        el.classList.add('is-lit')
        lit.push(el)
      }
    }
  }

  function debug(chunks, on) {
    gDebug.innerHTML = ''
    if (!on) return
    let html = ''
    for (const c of chunks) {
      const x = c.cx * W.CHUNK
      const y = c.cy * W.CHUNK
      html += `<rect class="dbg-chunk" x="${x}" y="${y}" width="${W.CHUNK}" height="${W.CHUNK}"/>`
      html += `<text class="dbg-label" x="${x + 1}" y="${y + 2.5}">${c.key}</text>`
      for (const p of c.ports) html += `<circle class="dbg-port" cx="${p.x}" cy="${p.y}" r=".9"/>`
      for (const p of c.pins) html += `<circle class="dbg-pin${p.used ? ' is-used' : ''}" cx="${p.x}" cy="${p.y}" r=".35"/>`
    }
    gDebug.innerHTML = html
  }

  function clear() {
    layer.innerHTML = ''
    gDebug.innerHTML = ''
    lit = []
    itemEls.clear()
  }

  return { apply, highlight, debug, clear, itemEl: id => itemEls.get(id) }
}
