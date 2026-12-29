// Drag to reorder a grid of equal tiles (`[data-id]`). With a mouse the drag
// starts on moving; on touch, after a long press, so a swipe still scrolls.
// Shift + arrow keys move the focused tile. The tiles are rearranged live and
// onDrop(id, prevId, nextId) gets the final neighbours (null at the ends).
const PRESS_MS = 320
const SLOP = 6
const EDGE = 72
const GLIDE = { duration: 170, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

export function createReorder(grid, scroller, { ignore, onDrop, onEnd }) {
  let press = null
  let drag = null
  let droppedAt = 0

  const tiles = () => [...grid.querySelectorAll('[data-id]')]
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

  // Puts `tile` in the place of `target`, sliding the others to their new cells.
  function place(tile, target) {
    const all = tiles()
    const before = new Map(all.map(el => [el, el.getBoundingClientRect()]))
    if (all.indexOf(tile) < all.indexOf(target)) target.after(tile)
    else target.before(tile)
    if (calm()) return
    for (const el of all) {
      if (el === drag?.tile) continue
      el.getAnimations().forEach(a => a.cancel())
      const from = before.get(el)
      const to = el.getBoundingClientRect()
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], GLIDE)
    }
  }

  function drop(tile) {
    const all = tiles()
    const i = all.indexOf(tile)
    onDrop(tile.dataset.id, all[i - 1]?.dataset.id ?? null, all[i + 1]?.dataset.id ?? null)
  }

  // The cell closest to the pointer, from the layout and not from what is
  // painted, so the tiles still sliding do not count twice.
  function cellAt(x, y) {
    const box = grid.getBoundingClientRect()
    const px = x - box.left + grid.offsetLeft
    const py = y - box.top + grid.offsetTop
    let best = null
    let min = Infinity
    for (const el of tiles()) {
      const d = Math.hypot(el.offsetLeft + el.offsetWidth / 2 - px, el.offsetTop + el.offsetHeight / 2 - py)
      if (d < min) { min = d; best = el }
    }
    return best
  }

  function frame() {
    if (!drag) return
    const box = scroller.getBoundingClientRect()
    const up = box.top + EDGE - drag.y
    const down = drag.y - (box.bottom - EDGE)
    if (up > 0) scroller.scrollTop -= Math.min(up, EDGE) / 5
    else if (down > 0) scroller.scrollTop += Math.min(down, EDGE) / 5
    drag.ghost.style.transform = `translate(${drag.x - drag.x0}px, ${drag.y - drag.y0}px) scale(1.06)`
    const cell = cellAt(drag.x, drag.y)
    if (cell && cell !== drag.tile) place(drag.tile, cell)
    drag.raf = requestAnimationFrame(frame)
  }

  function start() {
    const { tile, x0, y0, x, y, id, touch } = press
    clearTimeout(press.timer)
    press = null
    const box = tile.getBoundingClientRect()
    const ghost = tile.cloneNode(true)
    ghost.removeAttribute('data-id')
    ghost.setAttribute('aria-hidden', 'true')
    ghost.classList.add('is-ghost')
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` })
    grid.parentElement.append(ghost)
    tile.classList.add('is-dragging')
    grid.classList.add('is-sorting')
    drag = { tile, ghost, x0, y0, x, y, id, origin: tiles(), raf: 0 }
    if (touch) navigator.vibrate?.(12)
    frame()
  }

  function end(commit) {
    if (press) { clearTimeout(press.timer); press = null }
    if (!drag) return
    const { tile, ghost, origin, raf } = drag
    cancelAnimationFrame(raf)
    ghost.remove()
    tile.classList.remove('is-dragging')
    grid.classList.remove('is-sorting')
    drag = null
    droppedAt = Date.now()
    if (!commit) origin.forEach(el => grid.append(el))
    else if (tiles().some((el, i) => el !== origin[i])) drop(tile)
    onEnd?.()
  }

  grid.addEventListener('pointerdown', e => {
    if (press || drag) { end(false); return }
    if (e.button !== 0) return
    const tile = e.target.closest('[data-id]')
    if (!tile || e.target.closest(ignore)) return
    const touch = e.pointerType !== 'mouse'
    press = { tile, touch, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, timer: touch ? setTimeout(start, PRESS_MS) : 0 }
  })

  const onMove = e => {
    const cur = drag ?? press
    if (!cur || e.pointerId !== cur.id) return
    cur.x = e.clientX
    cur.y = e.clientY
    if (!press || Math.hypot(press.x - press.x0, press.y - press.y0) < SLOP) return
    if (press.touch) end(false)
    else start()
  }
  const onUp = e => { if (e.pointerId === (drag ?? press)?.id) end(true) }
  const onCancel = e => { if (e.pointerId === (drag ?? press)?.id) end(false) }
  const onKey = e => {
    if (e.key !== 'Escape' || !drag) return
    e.stopImmediatePropagation()
    end(false)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('keydown', onKey, true)

  // Once the drag is on, the finger moves the photo and not the page.
  grid.addEventListener('touchmove', e => { if (drag) e.preventDefault() }, { passive: false })
  grid.addEventListener('contextmenu', e => { if (drag || press?.touch) e.preventDefault() })
  // The click that follows the release belongs to the drag.
  grid.addEventListener('click', e => {
    if (!drag && Date.now() - droppedAt > 80) return
    e.preventDefault()
    e.stopPropagation()
  }, true)

  grid.addEventListener('keydown', e => {
    if (!e.shiftKey || drag || !e.key.startsWith('Arrow')) return
    const tile = e.target.closest('[data-id]')
    if (!tile) return
    e.preventDefault()
    const all = tiles()
    const columns = all.filter(el => el.offsetTop === all[0].offsetTop).length
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key]
    const target = all[all.indexOf(tile) + step]
    if (!target) return
    const focused = document.activeElement
    place(tile, target)
    drop(tile)
    focused?.focus()
  })

  return {
    active: () => !!drag,
    cancel: () => end(false),
    destroy() {
      end(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
    },
  }
}
