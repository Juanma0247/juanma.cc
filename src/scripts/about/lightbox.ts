// Fullscreen photo viewer with zoom, pan and swipe. While an original loads,
// its small thumbnail (same proportions) stays underneath, blurred.
type Item = { thumb: string, full: string, alt: string }

export function createLightbox() {
  const lb = document.getElementById('lightbox') as HTMLElement
  // Out of `.contenedor` (its own stacking context) so it covers the navbar.
  document.body.appendChild(lb)
  const lbImg = document.getElementById('lb-img') as HTMLImageElement
  const lbCounter = document.getElementById('lb-counter') as HTMLElement
  const fullReady = new Set<string>()
  let items: Item[] = []
  let index = 0
  let requestClose = () => close()

  const MIN_SCALE = 1
  const MAX_SCALE = 4
  const CONTROL_GAP = 56
  let scale = 1
  let panX = 0
  let panY = 0

  function preloadFull(i: number) {
    const url = items[(i + items.length) % items.length]?.full
    if (!url || fullReady.has(url)) return Promise.resolve(url)
    return new Promise<string>(resolve => {
      const im = new Image()
      im.onload = () => { fullReady.add(url); resolve(url) }
      im.onerror = () => resolve(url)
      im.src = url
    })
  }

  function applyTransform() {
    lbImg.style.transform = scale === 1 ? '' : `translate(${panX}px, ${panY}px) scale(${scale})`
  }

  function clampPan() {
    const maxX = (lbImg.clientWidth * (scale - 1)) / 2
    const maxY = (lbImg.clientHeight * (scale - 1)) / 2
    panX = Math.min(maxX, Math.max(-maxX, panX))
    panY = Math.min(maxY, Math.max(-maxY, panY))
  }

  function setScale(next: number) {
    scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next))
    lbImg.classList.toggle('is-zoomed', scale > 1)
    if (scale === 1) { panX = 0; panY = 0 } else clampPan()
    applyTransform()
  }

  function resetZoom() {
    scale = 1
    panX = 0
    panY = 0
    lbImg.classList.remove('is-zoomed', 'is-dragging')
    applyTransform()
  }

  // Controls sit flush against the image's edges; when the image leaves an
  // empty margin on an axis, they float there instead.
  function updateLayout() {
    const w = lbImg.clientWidth
    const h = lbImg.clientHeight
    if (!w || !h) return
    const gapX = Math.max(0, (window.innerWidth - w) / 2)
    const gapY = Math.max(0, (window.innerHeight - h) / 2)
    lb.style.setProperty('--lb-gap-x', `${Math.round(gapX)}px`)
    lb.style.setProperty('--lb-gap-y', `${Math.round(gapY)}px`)
    lb.classList.toggle('lb-x-outside', gapX >= CONTROL_GAP)
    lb.classList.toggle('lb-y-outside', gapY >= CONTROL_GAP)
  }
  lbImg.addEventListener('load', updateLayout)
  window.addEventListener('resize', updateLayout)

  function render() {
    const i = index
    const item = items[i]
    lbCounter.textContent = `${i + 1} / ${items.length}`
    lbImg.alt = item.alt
    if (fullReady.has(item.full)) {
      lb.classList.remove('is-loading')
      lbImg.src = item.full
    } else {
      lb.classList.add('is-loading')
      lbImg.src = item.thumb
      preloadFull(i).then(url => {
        if (index !== i) return
        lbImg.src = url
        lb.classList.remove('is-loading')
      })
    }
    if (lbImg.complete) updateLayout()
    preloadFull(i + 1)
    preloadFull(i - 1)
  }

  function open(list: Item[], start: number, onRequestClose?: () => void) {
    items = list
    index = start
    requestClose = onRequestClose ?? close
    resetZoom()
    render()
    lb.classList.add('is-open')
  }

  function close() {
    lb.classList.remove('is-open')
    resetZoom()
  }

  function nav(dir: number) {
    index = (index + dir + items.length) % items.length
    resetZoom()
    render()
  }

  document.getElementById('lb-next')!.addEventListener('click', e => { e.stopPropagation(); nav(1) })
  document.getElementById('lb-prev')!.addEventListener('click', e => { e.stopPropagation(); nav(-1) })
  document.getElementById('lb-close')!.addEventListener('click', () => requestClose())
  lb.addEventListener('click', e => { if (e.target === lb || e.target === lbImg.parentElement) requestClose() })

  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('is-open')) return
    if (e.key === 'Escape') requestClose()
    else if (e.key === 'ArrowRight') nav(1)
    else if (e.key === 'ArrowLeft') nav(-1)
  })

  lb.addEventListener('wheel', e => {
    if (!lb.classList.contains('is-open')) return
    e.preventDefault()
    setScale(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
  }, { passive: false })

  let dragging = false
  let dragX = 0
  let dragY = 0
  let startPanX = 0
  let startPanY = 0

  lbImg.addEventListener('mousedown', e => {
    if (scale === 1) return
    dragging = true
    dragX = e.clientX
    dragY = e.clientY
    startPanX = panX
    startPanY = panY
    lbImg.classList.add('is-dragging')
  })
  window.addEventListener('mousemove', e => {
    if (!dragging) return
    panX = startPanX + (e.clientX - dragX)
    panY = startPanY + (e.clientY - dragY)
    clampPan()
    applyTransform()
  })
  window.addEventListener('mouseup', () => {
    dragging = false
    lbImg.classList.remove('is-dragging')
  })

  lbImg.addEventListener('dblclick', () => setScale(scale > 1 ? 1 : 2.5))

  // One finger swipes (or pans once zoomed), two fingers pinch, double tap zooms.
  let touchMode: 'none' | 'swipe' | 'pan' | 'pinch' = 'none'
  let touchX = 0
  let touchY = 0
  let pinchDist = 0
  let pinchScale = 1
  let lastTap = 0
  const dist = (a: Touch, b: Touch) => Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)

  lb.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      touchMode = 'pinch'
      pinchDist = dist(e.touches[0], e.touches[1])
      pinchScale = scale
      return
    }
    if (e.touches.length !== 1) return
    const now = Date.now()
    if (now - lastTap < 300) {
      lastTap = 0
      touchMode = 'none'
      setScale(scale > 1 ? 1 : 2.5)
      return
    }
    lastTap = now
    touchX = e.touches[0].clientX
    touchY = e.touches[0].clientY
    if (scale > 1) {
      touchMode = 'pan'
      startPanX = panX
      startPanY = panY
    } else touchMode = 'swipe'
  }, { passive: true })

  lb.addEventListener('touchmove', e => {
    if (touchMode === 'pinch' && e.touches.length === 2) {
      e.preventDefault()
      setScale(pinchScale * (dist(e.touches[0], e.touches[1]) / pinchDist))
    } else if (touchMode === 'pan' && e.touches.length === 1) {
      e.preventDefault()
      panX = startPanX + (e.touches[0].clientX - touchX)
      panY = startPanY + (e.touches[0].clientY - touchY)
      clampPan()
      applyTransform()
    }
  }, { passive: false })

  lb.addEventListener('touchend', e => {
    if (touchMode === 'swipe') {
      const dx = e.changedTouches[0].clientX - touchX
      if (Math.abs(dx) > 45) nav(dx < 0 ? 1 : -1)
    }
    if (e.touches.length === 0) touchMode = 'none'
  }, { passive: true })

  return { open, close, isOpen: () => lb.classList.contains('is-open') }
}
