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

export async function uploadPhoto(storage, file, onProgress) {
  const id = newId()
  const variants = await makeVariants(file)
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
  return { id, record: { u, paths, w: variants.l.w, h: variants.l.h, taken: file.lastModified || Date.now(), added: Date.now(), name: file.name.slice(0, 120) } }
}

export async function deleteFiles(storage, photo) {
  await Promise.all(Object.values(photo.paths ?? {}).map(path => deleteObject(ref(storage, path)).catch(() => {})))
}
