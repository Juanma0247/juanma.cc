import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage'
import { SIZES } from './photos.js'

const QUALITY = { s: 0.78, m: 0.82, l: 0.88 }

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
      const scale = Math.min(1, SIZES[size] / long)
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
    out.w = bitmap.width
    out.h = bitmap.height
  } finally {
    bitmap.close?.()
  }
  return out
}

// The JPEG as the camera wrote it, minus everything that is not the picture:
// EXIF, XMP, GPS, maker notes, thumbnails, multi-picture data and whatever
// phones append after the image (motion clips). The compressed data is copied
// byte for byte, so no quality is lost. Kept: JFIF, the colour profile, the
// Adobe colour marker and, when the photo is turned, a tiny EXIF holding only
// the orientation. Null for anything that is not a well-formed JPEG.
export async function cleanJpeg(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const v = new DataView(bytes.buffer)
  if (v.getUint16(0) !== 0xffd8) return null
  const parts = [bytes.subarray(0, 2)]
  let orientation = 1
  let o = 2
  while (o + 4 <= bytes.length) {
    const marker = v.getUint16(o)
    if ((marker & 0xff00) !== 0xff00) return null
    if (marker === 0xffda) break
    const end = o + 2 + v.getUint16(o + 2)
    const seg = bytes.subarray(o, end)
    const id = String.fromCharCode(...bytes.subarray(o + 4, Math.min(end, o + 16)))
    if (marker === 0xffe1 && id.startsWith('Exif')) orientation = readOrientation(v, o + 10) || 1
    const keep = marker < 0xffe0 || marker > 0xffef
      ? marker !== 0xfffe
      : marker === 0xffe0 || marker === 0xffee || (marker === 0xffe2 && id.startsWith('ICC_PROFILE'))
    if (keep) parts.push(seg)
    o = end
  }
  // From the first scan to the end-of-image marker; 0xFF inside the scans is
  // always followed by 0x00 or a restart/next marker, never by 0xD9.
  let eoi = -1
  for (let i = o; i < bytes.length - 1; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) { eoi = i + 2; break }
  }
  if (eoi < 0) return null
  if (orientation !== 1) parts.splice(1, 0, orientationExif(orientation))
  parts.push(bytes.subarray(o, eoi))
  return new Blob(parts, { type: 'image/jpeg' })
}

function readOrientation(v, tiff) {
  const le = v.getUint16(tiff) === 0x4949
  const ifd = tiff + v.getUint32(tiff + 4, le)
  const n = v.getUint16(ifd, le)
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12
    if (v.getUint16(e, le) === 0x0112) return v.getUint16(e + 8, le)
  }
  return 0
}

function orientationExif(value) {
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0, 0, 0, 0, 0]
  return new Uint8Array([0xff, 0xe1, 0, body.length + 2, ...body])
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
  const [variants, taken, original] = await Promise.all([makeVariants(file), takenAt(file), file.type === 'image/jpeg' ? cleanJpeg(file) : null])
  const { w, h } = variants
  delete variants.w
  delete variants.h
  if (original) variants.o = { blob: original, type: 'image/jpeg', ext: 'jpg' }
  const total = Object.values(variants).reduce((acc, v) => acc + v.blob.size, 0)
  const sent = {}
  const u = {}
  const paths = {}
  await Promise.all(Object.entries(variants).map(async ([size, v]) => {
    const path = `content/${id}/${size}.${v.ext ?? 'webp'}`
    const task = uploadBytesResumable(ref(storage, path), v.blob, {
      contentType: v.type ?? 'image/webp',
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
  return { id, record: { u, paths, w, h, taken: taken || file.lastModified || Date.now(), added: Date.now(), name: file.name.slice(0, 120) } }
}

export async function deleteFiles(storage, photo) {
  await Promise.all(Object.values(photo.paths ?? {}).map(path => deleteObject(ref(storage, path)).catch(() => {})))
}
