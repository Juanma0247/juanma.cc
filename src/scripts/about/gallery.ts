import { aspect, byOrder, fetchPublic, justify, photoSources, photoSrcForWidth, photoSrcset, toList } from '../../lib/content/photos.js'
import { createLightbox } from './lightbox'

type Photo = { id: string, w: number, h: number, t?: number, cld?: string, u?: Record<string, string> }

const TURN_MS = 7000
const GAP = 2

const banner = document.getElementById('ab-banner') as HTMLElement
const rowsEl = banner.querySelector('.ab-banner__rows') as HTMLElement
const nameEl = banner.querySelector('.ab-banner__name') as HTMLElement
const countEls = document.querySelectorAll<HTMLElement>('[data-ab-count]')
const gallery = document.getElementById('ab-gallery') as HTMLElement
// Out of `.contenedor` (its own stacking context) so it covers the navbar.
document.body.appendChild(gallery)
const galleryBody = gallery.querySelector('.ab-gallery__body') as HTMLElement
const altText = () => document.getElementById('ab-photo-alt')?.textContent?.trim() || 'Juan Manuel'

let photos: Photo[] = toList(JSON.parse(document.getElementById('ab-photos')!.textContent || '{}')).sort(byOrder)
const lightbox = createLightbox()

const motionOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('collage-motion') === 'off'

function setCount() {
  countEls.forEach(el => { el.textContent = String(photos.length) })
  banner.classList.toggle('is-empty', photos.length === 0)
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

// ── Banner: three rows around the name that go through every photo in order ──
let page: HTMLElement | null = null
let pageStart = 0
let pageCount = 0
let pageRun = 0
let turnTimer = 0
let turning = false
let lastWidth = 0
let visible = true
let hovering = false

function bannerRowHeight() {
  return (rowsEl.clientHeight - GAP * 2) / 3
}

const paused = () => motionOff() || !visible || hovering || document.hidden || gallery.classList.contains('is-open')

function buildPage(start: number, fade: boolean) {
  const height = bannerRowHeight()
  const shown: Photo[] = []
  // Takes the next photos while they bring the row closer to its width, so
  // they are cropped as little as possible.
  const take = (width: number) => {
    const row: Photo[] = []
    let sum = 0
    for (;;) {
      const photo = photos[(start + shown.length) % photos.length]
      const next = sum + aspect(photo)
      const target = Math.max(width - GAP * row.length, 1) / height
      if (row.length && Math.abs(Math.log(next / target)) >= Math.abs(Math.log(sum / target))) return row
      row.push(photo)
      shown.push(photo)
      sum = next
    }
  }
  const full = rowsEl.clientWidth
  const side = (full - nameEl.offsetWidth) / 2 - GAP
  const el = document.createElement('div')
  el.className = fade ? 'ab-banner__page is-next' : 'ab-banner__page'
  const strip = (width: number, className: string, eager = false) => {
    const box = document.createElement('div')
    box.className = className
    for (const photo of take(width)) {
      const tile = document.createElement('span')
      tile.className = 'ab-banner__tile'
      tile.style.flexGrow = String(aspect(photo))
      tile.dataset.id = photo.id
      const image = img(eager)
      if (fade) {
        image.loading = 'eager'
        image.className = ''
      }
      tile.append(image)
      box.append(tile)
    }
    return box
  }
  const middle = document.createElement('div')
  middle.className = 'ab-banner__row'
  const hole = document.createElement('span')
  hole.className = 'ab-banner__hole'
  el.append(strip(full, 'ab-banner__row', !fade))
  middle.append(strip(side, 'ab-banner__side'), hole, strip(side, 'ab-banner__side'))
  el.append(middle, strip(full, 'ab-banner__row'))
  return { el, shown }
}

// Shows the photos from `start` on. With `fade`, the page waits for all of its
// photos and then fades in over the current one.
async function showPage(start: number, fade = false, force = false) {
  if (!rowsEl.clientWidth || !photos.length) return
  const run = ++pageRun
  clearTimeout(turnTimer)
  turning = fade
  lastWidth = rowsEl.clientWidth
  const { el, shown } = buildPage(start, fade)
  rowsEl.append(el)
  const images = [...el.querySelectorAll('img')]
  images.forEach((image, i) => { image.src = photoSrcForWidth(shown[i], coverWidth(shown[i], image.parentElement!)) })
  if (fade) {
    await Promise.all(images.map(image => image.decode().catch(() => {})))
    if (run !== pageRun) {
      el.remove()
      return
    }
    turning = false
    if (paused() && !force) {
      el.remove()
      return
    }
    el.classList.add('is-in')
    setTimeout(() => { while (el.previousElementSibling) el.previousElementSibling.remove() }, 800)
  } else {
    rowsEl.replaceChildren(el)
    rowsEl.classList.add('is-ready')
  }
  page = el
  pageStart = start
  pageCount = shown.length
}

function schedule() {
  clearTimeout(turnTimer)
  if (turning || paused() || pageCount >= photos.length) return
  turnTimer = window.setTimeout(async () => {
    await showPage((pageStart + pageCount) % photos.length, true)
    schedule()
  }, TURN_MS)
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
    if (Math.abs(rowsEl.clientWidth - lastWidth) > 40) showPage(pageStart).then(schedule)
  }, 150)
}).observe(rowsEl)

banner.addEventListener('click', e => {
  if (nameEl.contains(e.target as Node)) return
  const id = (e.target as HTMLElement).closest<HTMLElement>('.ab-banner__tile')?.dataset.id
  openGallery(id)
})

// ── Gallery: every photo in justified rows, same order ─────────────────────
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

// juanma.cc/about#photos opens the whole gallery.
if (location.hash === '#photos') (window as any).whenActive(() => openGallery())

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
showPage(0)
schedule()

;(window as any).afterLoad(async () => {
  const live = await fetchPublic()
  if (!live) return
  const next = (toList(live) as Photo[]).sort(byOrder)
  const key = (list: Photo[]) => list.map(p => `${p.id}:${p.t}:${p.w}`).join()
  if (key(next) === key(photos)) return
  photos = next
  setCount()
  await showPage(0, !!page && !motionOff(), true)
  schedule()
})
