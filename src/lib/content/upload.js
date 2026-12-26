import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage'
import { MAX_PIXELS, SIZES } from './photos.js'

const QUALITY = { s: 0.78, m: 0.82, l: 0.92 }

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

function toBlob(canvas, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode'))), 'image/webp', quality))
}

// One WebP per size, drawn from the same decoded bitmap (createImageBitmap
// applies the EXIF orientation, and re-encoding drops every metadata field,
// GPS included).
export async function makeVariants(file) {
  const bitmap = await createImageBitmap(file)
  const long = Math.max(bitmap.width, bitmap.height)
  const out = {}
  try {
    for (const size of ['l', 'm', 's']) {
      const scale = size === 'l'
        ? Math.min(1, Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height)))
        : Math.min(1, SIZES[size] / long)
      const w = Math.round(bitmap.width * scale)
      const h = Math.round(bitmap.height * scale)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bitmap, 0, 0, w, h)
      out[size] = { blob: await toBlob(canvas, QUALITY[size]), w, h }
    }
  } finally {
    bitmap.close?.()
  }
  return out
}

// Capture time from the JPEG's EXIF (DateTimeOriginal, read as local time),
// or null. Only the first 128 KB are read; the photo itself keeps no metadata.
export async function takenAt(file) {
  try {
    const v = new DataView(await file.slice(0, 131072).arrayBuffer())
    if (v.getUint16(0) !== 0xffd8) return null
    let o = 2
    while (o + 4 < v.byteLength) {
      const marker = v.getUint16(o)
      const len = v.getUint16(o + 2)
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return readExifDate(v, o + 10)
      if ((marker & 0xff00) !== 0xff00) return null
      o += 2 + len
    }
  } catch {}
  return null
}

function readExifDate(v, tiff) {
  const le = v.getUint16(tiff) === 0x4949
  const u16 = at => v.getUint16(at, le)
  const u32 = at => v.getUint32(at, le)
  const find = (ifd, tag) => {
    const n = u16(ifd)
    for (let i = 0; i < n; i++) if (u16(ifd + 2 + i * 12) === tag) return ifd + 2 + i * 12
    return -1
  }
  const ifd0 = tiff + u32(tiff + 4)
  const exifPtr = find(ifd0, 0x8769)
  const entry = exifPtr >= 0 ? find(tiff + u32(exifPtr + 8), 0x9003) : find(ifd0, 0x0132)
  if (entry < 0) return null
  const start = tiff + u32(entry + 8)
  let text = ''
  for (let i = 0; i < 19; i++) text += String.fromCharCode(v.getUint8(start + i))
  const m = text.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/)
  if (!m) return null
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
  return Number.isFinite(t) && t > 0 ? t : null
}

export async function uploadPhoto(storage, file, onProgress) {
  const id = newId()
  const [variants, taken] = await Promise.all([makeVariants(file), takenAt(file)])
  const total = Object.values(variants).reduce((acc, v) => acc + v.blob.size, 0)
  const sent = {}
  const u = {}
  const paths = {}
  await Promise.all(Object.entries(variants).map(async ([size, v]) => {
    const path = `content/${id}/${size}.webp`
    const task = uploadBytesResumable(ref(storage, path), v.blob, {
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable',
    })
    task.on('state_changed', s => {
      sent[size] = s.bytesTransferred
      onProgress?.(Object.values(sent).reduce((a, b) => a + b, 0) / total)
    })
    await task
    u[size] = await getDownloadURL(task.snapshot.ref)
    paths[size] = path
  }))
  return { id, record: { u, paths, w: variants.l.w, h: variants.l.h, taken: taken || file.lastModified || Date.now(), added: Date.now(), name: file.name.slice(0, 120) } }
}

export async function deleteFiles(storage, photo) {
  await Promise.all(Object.values(photo.paths ?? {}).map(path => deleteObject(ref(storage, path)).catch(() => {})))
}
