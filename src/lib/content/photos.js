// Photo collection shown on juanma.cc/about. Kept free of Firebase imports so
// the site reads the public list with a plain fetch (no SDK download).
//
// content/photos/<id>         every photo (owner only): visible flag and files
// content/public/photos/<id>  only the visible ones, as the site needs them
// content/public/updated       time of the last change; while it is missing
//                              the site keeps the list it was built with
export const PATHS = { photos: 'content/photos', public: 'content/public/photos', updated: 'content/public/updated' }
export const PUBLIC_URL = 'https://juamdg-default-rtdb.firebaseio.com/content/public.json'

// Resolves to the visible photos, or null when the list cannot be trusted.
export async function fetchPublic(timeoutMs = 6000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(PUBLIC_URL, { signal: ctrl.signal, cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return data?.updated ? (data.photos ?? {}) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// Long side, in pixels, of each stored variant. `o` is the original file
// (metadata removed, pixels untouched), when there is one.
export const SIZES = { s: 480, m: 1200, l: 2400 }

const CLD_BASE = 'https://res.cloudinary.com/ob0lpyht/image/upload'
const CLD_FOLDER = 'mypage'

// Photos uploaded with the Content tool live in Storage (`u.s`, `u.m`, `u.l`
// and `u.o`); the first ones were on Cloudinary (`cld`), which resizes on demand.
export function photoSrc(photo, size) {
  if (photo.cld) {
    if (size === 'o') return `${CLD_BASE}/${CLD_FOLDER}/${photo.cld}`
    return `${CLD_BASE}/f_auto,q_auto,c_limit,w_${SIZES[size]},h_${SIZES[size]}/${CLD_FOLDER}/${photo.cld}`
  }
  if (size === 'o') return photo.u?.o ?? photo.u?.l ?? ''
  return photo.u?.[size] ?? photo.u?.l ?? ''
}

// Widths Cloudinary is asked for: steps keep the CDN cache warm instead of
// one variant per pixel.
const CLD_STEPS = [240, 320, 480, 640, 800, 1000, 1200, 1600, 2000, 2400, 3200, 4000]

// Every source of a photo from smallest to largest, with its pixel width. The
// last one is the uploaded file untouched (no resizing or recompression).
export function photoSources(photo) {
  if (photo.cld) {
    const steps = CLD_STEPS.filter(w => w < photo.w)
    return [...steps.map(w => ({ w, src: `${CLD_BASE}/f_auto,q_auto:best,c_limit,w_${w}/${CLD_FOLDER}/${photo.cld}` })), { w: photo.w, src: photoSrc(photo, 'o') }]
  }
  return ['s', 'm', 'l', 'o'].filter(size => photo.u?.[size]).map(size => ({ w: variantWidth(photo, size), src: photo.u[size] }))
}

// Smallest source at least `px` wide (the largest if none is).
export function photoSrcForWidth(photo, px) {
  const list = photoSources(photo)
  return (list.find(s => s.w >= px) ?? list[list.length - 1]).src
}

export function photoSrcset(photo) {
  return photoSources(photo).map(s => `${s.src} ${s.w}w`).join(', ')
}

function variantWidth(photo, size) {
  if (size === 'o') return photo.w
  const scale = Math.min(1, SIZES[size] / Math.max(photo.w, photo.h))
  return Math.round(photo.w * scale)
}

export function publicEntry(photo) {
  const entry = { w: photo.w, h: photo.h, t: photo.taken || photo.added || 0 }
  if (photo.cld) entry.cld = photo.cld
  else entry.u = photo.u
  if (photo.pos != null) entry.pos = photo.pos
  return entry
}

// The order set by hand in Content (`pos`). Photos without a place yet (just
// uploaded) go first, newest first. Works on full records and public entries.
export function byOrder(a, b) {
  const pa = a.pos ?? -Infinity
  const pb = b.pos ?? -Infinity
  if (pa !== pb) return pa - pb
  return shotTime(b) - shotTime(a)
}

const shotTime = photo => photo.t || photo.taken || photo.added || 0

export function toList(obj) {
  return Object.entries(obj ?? {})
    .filter(([, p]) => p && p.w > 0 && p.h > 0)
    .map(([id, p]) => ({ id, ...p }))
}

export const aspect = photo => photo.w / photo.h

// Justified rows: photos are added to a row until it would be at least as
// wide as the container at the target height, then the row is scaled to fit.
// Returns [{ photos, height }]; a short last row keeps the target height.
export function justify(photos, width, rowHeight, gap) {
  const rows = []
  let row = []
  let sum = 0
  for (const photo of photos) {
    row.push(photo)
    sum += aspect(photo)
    const natural = sum * rowHeight + gap * (row.length - 1)
    if (natural >= width) {
      rows.push({ photos: row, height: (width - gap * (row.length - 1)) / sum })
      row = []
      sum = 0
    }
  }
  if (row.length) rows.push({ photos: row, height: rowHeight, last: true })
  return rows
}
