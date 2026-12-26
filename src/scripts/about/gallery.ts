import { aspect, byNewest, fetchPublic, justify, photoSources, photoSrcForWidth, photoSrcset, toList } from '../../lib/content/photos.js'
import { createLightbox } from './lightbox'

type Photo = { id: string, w: number, h: number, t?: number, cld?: string, u?: Record<string, string> }

const SWAP_MS = 3400
const GAP = 2

const banner = document.getElementById('ab-banner') as HTMLElement
const rowsEl = banner.querySelector('.ab-banner__rows') as HTMLElement
const countEls = document.querySelectorAll<HTMLElement>('[data-ab-count]')
const gallery = document.getElementById('ab-gallery') as HTMLElement
// Out of `.contenedor` (its own stacking context) so it covers the navbar.
document.body.appendChild(gallery)
const galleryBody = gallery.querySelector('.ab-gallery__body') as HTMLElement
const altText = () => document.getElementById('ab-photo-alt')?.textContent?.trim() || 'Juan Manuel'

let photos: Photo[] = toList(JSON.parse(document.getElementById('ab-photos')!.textContent || '{}')).sort(byNewest)
const lightbox = createLightbox()

const motionOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('collage-motion') === 'off'

function setCount() {
  countEls.forEach(el => { el.textContent = String(photos.length) })
  banner.hidden = photos.length === 0
}

function img(eager = false) {
  const el = new Image()
  el.alt = altText()
  el.decoding = 'async'
  el.draggable = false
  if (eager) el.fetchPriority = 'high'
  else el.loading = 'lazy'
  el.className = 'fade-in'
  el.onload = () => el.classList.add('is-loaded')
  return el
}

// Width in device pixels a photo needs to cover a tile (object-fit: cover).
function coverWidth(photo: Photo, tile: HTMLElement) {
  const dpr = Math.min(devicePixelRatio || 1, 3)
  return Math.ceil(Math.max(tile.clientWidth, tile.clientHeight * aspect(photo)) * dpr)
}

// ── Banner: two justified rows, newest photos first, that keep swapping ─────
let shown: Photo[] = []
let queue: Photo[] = []
let tiles: HTMLElement[] = []
let swapTimer = 0
let lastWidth = 0
let visible = true
let hovering = false

function bannerRowHeight() {
  return rowsEl.clientHeight / 2 - GAP / 2
}

function renderBanner() {
  const width = rowsEl.clientWidth
  if (!width || !photos.length) return
  lastWidth = width
  const order = photos
  const rows = justify(order, width, bannerRowHeight(), GAP).slice(0, 2)
  shown = rows.flatMap(r => r.photos)
  queue = order.filter(p => !shown.includes(p))
  tiles = []
  rowsEl.replaceChildren(...rows.map((row, r) => {
    const rowEl = document.createElement('div')
    rowEl.className = 'ab-banner__row'
    for (const photo of row.photos) {
      const tile = document.createElement('span')
      tile.className = 'ab-banner__tile'
      tile.style.flexGrow = String(aspect(photo))
      tile.dataset.id = photo.id
      tile.append(img(r === 0))
      rowEl.append(tile)
      tiles.push(tile)
    }
    return rowEl
  }))
  tiles.forEach((tile, i) => { tile.querySelector('img')!.src = photoSrcForWidth(shown[i], coverWidth(shown[i], tile)) })
  banner.classList.add('is-ready')
}

// Swap one tile for the queued photo whose shape is closest, so the crop
// barely changes; the old photo goes to the back of the queue.
function swap() {
  if (!queue.length || !tiles.length) return
  const i = Math.floor(Math.random() * tiles.length)
  const tile = tiles[i]
  const target = parseFloat(tile.style.flexGrow)
  let best = 0
  for (let k = 1; k < Math.min(queue.length, 8); k++) {
    if (Math.abs(aspect(queue[k]) - target) < Math.abs(aspect(queue[best]) - target)) best = k
  }
  const next = queue.splice(best, 1)[0]
  const prev = shown[i]
  const el = new Image()
  el.alt = altText()
  el.decoding = 'async'
  el.className = 'ab-banner__next'
  el.onload = () => {
    tile.append(el)
    requestAnimationFrame(() => el.classList.add('is-in'))
    setTimeout(() => {
      tile.querySelectorAll('img').forEach(old => { if (old !== el) old.remove() })
      el.className = 'fade-in is-loaded'
    }, 700)
  }
  el.src = photoSrcForWidth(next, coverWidth(next, tile))
  shown[i] = next
  tile.dataset.id = next.id
  queue.push(prev)
}

function schedule() {
  clearTimeout(swapTimer)
  if (motionOff() || !visible || hovering || document.hidden || gallery.classList.contains('is-open')) return
  swapTimer = window.setTimeout(() => { swap(); schedule() }, SWAP_MS)
}

new IntersectionObserver(entries => {
  visible = entries[0].isIntersecting
  schedule()
}).observe(banner)
banner.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovering = true; schedule() } })
banner.addEventListener('pointerleave', () => { hovering = false; schedule() })
document.addEventListener('visibilitychange', schedule)

let resizeTimer = 0
new ResizeObserver(() => {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    if (Math.abs(rowsEl.clientWidth - lastWidth) > 40) renderBanner()
  }, 150)
}).observe(rowsEl)

banner.addEventListener('click', e => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('.ab-banner__tile')?.dataset.id
  openGallery(id)
})

// ── Gallery: every photo in justified rows, newest first ────────────────────
let galleryOrder: Photo[] = []
let galleryWidth = 0

function galleryRowHeight() {
  return innerWidth < 768 ? 150 : 250
}

function renderGallery() {
  const width = galleryBody.clientWidth
  if (!width) return
  galleryWidth = width
  const rows = justify(galleryOrder, width, galleryRowHeight(), GAP)
  const grid = document.createElement('div')
  grid.className = 'ab-gallery__grid'
  let index = 0
  for (const row of rows) {
    const rowEl = document.createElement('div')
    rowEl.className = 'ab-gallery__row'
    rowEl.style.height = `${Math.round(row.height)}px`
    for (const photo of row.photos) {
      const btn = document.createElement('button')
      btn.className = 'ab-gallery__item'
      btn.style.width = `${aspect(photo) * row.height}px`
      btn.style.flexGrow = row.last ? '0' : String(aspect(photo))
      btn.dataset.index = String(index++)
      const el = img()
      el.srcset = photoSrcset(photo)
      el.sizes = `${Math.ceil(aspect(photo) * row.height)}px`
      btn.setAttribute('aria-label', el.alt)
      btn.append(el)
      rowEl.append(btn)
    }
    grid.append(rowEl)
  }
  galleryBody.replaceChildren(grid)
  roundEnd(grid)
}

// The grid only rounds its outer corners. When the last row stops short, its
// last photo and the last photo of the row above become outer corners too:
// both get the round bottom-right corner, and the step between them gets a
// soft top-right corner. A full last row needs only its bottom-right corner.
function roundEnd(grid: HTMLElement) {
  const rowEls = grid.children
  const lastRow = rowEls[rowEls.length - 1] as HTMLElement | undefined
  const lastItem = lastRow?.lastElementChild as HTMLElement | null
  if (!lastRow || !lastItem) return
  lastItem.classList.add('is-br')
  const short = grid.getBoundingClientRect().right - lastItem.getBoundingClientRect().right > 4
  if (!short) return
  const above = rowEls[rowEls.length - 2]?.lastElementChild as HTMLElement | null
  if (above) {
    above.classList.add('is-br')
    lastItem.classList.add('is-step')
  } else {
    lastItem.classList.add('is-tr')
  }
}

function openGallery(firstId?: string) {
  gallery.classList.add('is-open')
  document.documentElement.classList.add('ab-locked')
  history.pushState({ abGallery: true }, '')
  galleryOrder = photos
  renderGallery()
  galleryBody.scrollTop = 0
  // Coming from a banner photo: bring that photo into view.
  const index = galleryOrder.findIndex(p => p.id === firstId)
  if (index > 0) galleryBody.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'center' })
  ;(gallery.querySelector('.ab-gallery__close') as HTMLElement).focus({ preventScroll: true })
  schedule()
}

function closeGallery() {
  gallery.classList.remove('is-open')
  document.documentElement.classList.remove('ab-locked')
  schedule()
}

addEventListener('popstate', () => {
  if (lightbox.isOpen()) lightbox.close()
  else if (gallery.classList.contains('is-open')) closeGallery()
})

gallery.addEventListener('click', e => {
  const target = e.target as HTMLElement
  const item = target.closest<HTMLElement>('.ab-gallery__item')
  if (item) {
    history.pushState({ abLightbox: true }, '')
    const shownSrc = item.querySelector('img')?.currentSrc
    const index = Number(item.dataset.index)
    lightbox.open(galleryOrder.map((p, i) => ({
      w: p.w,
      h: p.h,
      alt: altText(),
      sources: photoSources(p),
      shown: i === index ? shownSrc : undefined,
    })), index, () => history.back())
    return
  }
  const btn = target.closest<HTMLElement>('[data-ab-act]')
  if (!btn) return
  if (btn.dataset.abAct === 'close') history.back()
})

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && gallery.classList.contains('is-open') && !lightbox.isOpen()) history.back()
})

new ResizeObserver(() => {
  if (gallery.classList.contains('is-open') && Math.abs(galleryBody.clientWidth - galleryWidth) > 20) renderGallery()
}).observe(galleryBody)

// ── Start: the list built into the page, then the live one ──────────────────
setCount()
renderBanner()
schedule()

;(window as any).afterLoad(async () => {
  const live = await fetchPublic()
  if (!live) return
  const next = (toList(live) as Photo[]).sort(byNewest)
  const key = (list: Photo[]) => list.map(p => `${p.id}:${p.t}:${p.w}`).join()
  if (key(next) === key(photos)) return
  photos = next
  setCount()
  renderBanner()
})
