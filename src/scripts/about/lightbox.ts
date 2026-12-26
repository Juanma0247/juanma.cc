// Fullscreen photo viewer. The photo keeps its final size from the start and
// its quality only goes up: it shows the best version already in the browser,
// then loads larger ones one after another up to the largest screen version;
// the original file, often tens of megabytes, is fetched only once the photo
// is zoomed in. One click (or tap) zooms in where it lands and another zooms out; dragging pans, two
// fingers pinch, a horizontal swipe changes photo. Controls fade out while
// the pointer rests.
type Source = { w: number, src: string }
export type Item = { w: number, h: number, alt: string, sources: Source[], shown?: string }

const MAX_SCALE = 4
const CLICK_SCALE = 2.5
const IDLE_MS = 2200
const TAP_MOVE = 6

export function createLightbox() {
  const lb = document.getElementById('lightbox') as HTMLElement
  // Out of `.contenedor` (its own stacking context) so it covers the navbar.
  document.body.appendChild(lb)
  const stage = lb.querySelector('.lightbox__stage') as HTMLElement
  const lbImg = document.getElementById('lb-img') as HTMLImageElement
  const quality = document.getElementById('lb-quality') as HTMLElement
  const qualityText = quality.querySelector('span') as HTMLElement
  const loaded = new Set<string>()
  const natural = new Map<string, number>()
  let items: Item[] = []
  let index = 0
  let token = 0
  let requestClose = () => close()

  let scale = 1
  let panX = 0
  let panY = 0

  // ── Progressive quality ──
  function load(src: string) {
    if (loaded.has(src)) return Promise.resolve(true)
    return new Promise<boolean>(resolve => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = () => { loaded.add(src); natural.set(src, im.naturalWidth); (im.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => resolve(true)) }
      im.onerror = () => resolve(false)
      im.src = src
    })
  }

  const originalOf = (item: Item) => item.sources[item.sources.length - 1]
  // Every version but the original (a lone source is all there is).
  const screenSources = (item: Item) => item.sources.length > 1 ? item.sources.slice(0, -1) : item.sources

  // From the current version, roughly doubling each time, ending at the
  // largest screen version.
  function ladder(item: Item, from: number) {
    const bigger = screenSources(item).filter(s => s.w > from)
    const steps: Source[] = []
    let last = from
    for (const s of bigger) {
      if (s.w >= last * 1.8 || s === bigger[bigger.length - 1]) { steps.push(s); last = s.w }
    }
    return steps
  }

  // Corner badge: real pixel width of the version on screen, a spinning ring
  // while a sharper one loads and a solid dot once the original is in.
  let lastMark: [Item, string | null, boolean] | null = null
  lbImg.addEventListener('load', () => {
    const src = lbImg.getAttribute('src')
    if (src && !natural.has(src)) {
      natural.set(src, lbImg.naturalWidth)
      if (lastMark?.[1] === src) mark(...lastMark)
    }
  })

  function mark(item: Item, src: string | null, loading: boolean) {
    lastMark = [item, src, loading]
    const w = src ? natural.get(src) ?? 0 : 0
    qualityText.textContent = w ? `${w} px` : ''
    const original = originalOf(item).src
    quality.classList.toggle('is-loading', loading)
    quality.classList.toggle('is-final', !loading && src === original)
  }

  async function show(i: number) {
    const my = ++token
    const item = items[i]
    lbImg.alt = item.alt
    lbImg.style.aspectRatio = `${item.w} / ${item.h}`
    lb.style.setProperty('--lb-ar', String(item.w / item.h))
    if (item.shown) loaded.add(item.shown)
    const have = [...item.sources].reverse().find(s => loaded.has(s.src))
    let from = 0
    if (have) {
      lbImg.src = have.src
      from = have.w
    } else {
      lbImg.removeAttribute('src')
      mark(item, null, true)
      const first = item.sources.find(s => s.w >= 480) ?? item.sources[0]
      lb.classList.add('is-loading')
      await load(first.src)
      if (my !== token) return
      lbImg.src = first.src
      from = first.w
    }
    lb.classList.remove('is-loading')
    const steps = ladder(item, from)
    mark(item, lbImg.getAttribute('src'), steps.length > 0)
    let shownW = from
    for (const [k, step] of steps.entries()) {
      if (!(await load(step.src))) { if (my === token && originalToken !== my) mark(item, lbImg.getAttribute('src'), false); return }
      if (my !== token) return
      if (lbImg.getAttribute('src') === originalOf(item).src || step.w <= shownW) return
      lbImg.src = step.src
      shownW = step.w
      mark(item, step.src, k < steps.length - 1 || originalToken === my)
    }
    // Warm the neighbours once this photo is complete.
    for (const d of [1, -1]) {
      const n = items[(i + d + items.length) % items.length]
      const list = screenSources(n)
      const mid = list.find(s => s.w >= 1000) ?? list[list.length - 1]
      if (my === token) load(mid.src)
    }
  }

  // The original, once: only after zooming in, and kept for this photo.
  let originalToken = -1
  async function loadOriginal() {
    const my = token
    const item = items[index]
    const original = originalOf(item)
    if (!item || originalToken === my || lbImg.getAttribute('src') === original.src) return
    originalToken = my
    mark(item, lbImg.getAttribute('src'), true)
    const ok = await load(original.src)
    if (my !== token) return
    if (ok) lbImg.src = original.src
    mark(item, lbImg.getAttribute('src'), false)
  }

  // ── Zoom and pan ──
  function apply() {
    lbImg.style.transform = scale === 1 ? '' : `translate(${panX}px, ${panY}px) scale(${scale})`
    lb.classList.toggle('is-zoomed', scale > 1)
    if (scale > 1) loadOriginal()
  }

  function clamp() {
    const maxX = (lbImg.clientWidth * (scale - 1)) / 2
    const maxY = (lbImg.clientHeight * (scale - 1)) / 2
    panX = Math.min(maxX, Math.max(-maxX, panX))
    panY = Math.min(maxY, Math.max(-maxY, panY))
  }

  // Zoom keeping the point under (x, y) still.
  function zoomAt(next: number, x: number, y: number) {
    const r = lbImg.getBoundingClientRect()
    const cx = r.left + r.width / 2 - panX
    const cy = r.top + r.height / 2 - panY
    const px = (x - cx - panX) / scale
    const py = (y - cy - panY) / scale
    scale = Math.min(MAX_SCALE, Math.max(1, next))
    if (scale === 1) {
      panX = 0
      panY = 0
    } else {
      panX = x - cx - scale * px
      panY = y - cy - scale * py
      clamp()
    }
    apply()
  }

  function resetZoom() {
    scale = 1
    panX = 0
    panY = 0
    apply()
  }

  // ── Controls visibility ──
  let idleTimer = 0
  function wake() {
    lb.classList.remove('is-idle')
    clearTimeout(idleTimer)
    idleTimer = window.setTimeout(() => lb.classList.add('is-idle'), IDLE_MS)
  }
  lb.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') wake() })

  function open(list: Item[], start: number, onRequestClose?: () => void) {
    items = list
    index = start
    requestClose = onRequestClose ?? close
    lb.classList.toggle('is-single', items.length < 2)
    resetZoom()
    show(index)
    lb.classList.add('is-open')
    wake()
  }

  function close() {
    token++
    lb.classList.remove('is-open', 'is-loading')
    clearTimeout(idleTimer)
    resetZoom()
  }

  function nav(dir: number) {
    if (items.length < 2) return
    index = (index + dir + items.length) % items.length
    resetZoom()
    show(index)
  }

  document.getElementById('lb-next')!.addEventListener('click', e => { e.stopPropagation(); nav(1); wake() })
  document.getElementById('lb-prev')!.addEventListener('click', e => { e.stopPropagation(); nav(-1); wake() })
  document.getElementById('lb-close')!.addEventListener('click', e => { e.stopPropagation(); requestClose() })

  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('is-open')) return
    if (e.key === 'Escape') requestClose()
    else if (e.key === 'ArrowRight') nav(1)
    else if (e.key === 'ArrowLeft') nav(-1)
  })

  lb.addEventListener('wheel', e => {
    if (!lb.classList.contains('is-open')) return
    e.preventDefault()
    zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY)
  }, { passive: false })

  // ── Pointer: click to zoom, drag to pan, swipe, pinch ──
  const pointers = new Map<number, { x: number, y: number }>()
  let startX = 0
  let startY = 0
  let startPanX = 0
  let startPanY = 0
  let moved = false
  let downOnImage = false
  let pinchDist = 0
  let pinchScale = 1

  const dist = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(b.x - a.x, b.y - a.y)
  }

  stage.addEventListener('pointerdown', e => {
    if ((e.target as HTMLElement).closest('button')) return
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) {
      pinchDist = dist()
      pinchScale = scale
      moved = true
      return
    }
    downOnImage = e.target === lbImg
    startX = e.clientX
    startY = e.clientY
    startPanX = panX
    startPanY = panY
    moved = false
  })

  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      zoomAt(pinchScale * (dist() / pinchDist), (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    const dx = e.clientX - startX
    const dy = e.clientY - startY
    if (Math.hypot(dx, dy) > TAP_MOVE) moved = true
    if (scale > 1 && moved) {
      lb.classList.add('is-dragging')
      panX = startPanX + dx
      panY = startPanY + dy
      clamp()
      apply()
    }
  })

  function end(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    lb.classList.remove('is-dragging')
    if (pointers.size > 0) return
    const dx = e.clientX - startX
    if (!moved) {
      if (downOnImage) zoomAt(scale > 1 ? 1 : CLICK_SCALE, e.clientX, e.clientY)
      else if (scale > 1) resetZoom()
      else requestClose()
      wake()
    } else if (scale === 1 && Math.abs(dx) > 45 && e.pointerType !== 'mouse') {
      nav(dx < 0 ? 1 : -1)
    }
  }
  stage.addEventListener('pointerup', end)
  stage.addEventListener('pointercancel', end)

  return { open, close, isOpen: () => lb.classList.contains('is-open') }
}
