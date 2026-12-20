import { ref, push, set, update, remove, onValue, serverTimestamp, increment } from 'firebase/database'
import { ref as sref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage'
import { PATHS, LIMITS, RATING } from './config.js'
import { splitArtists } from './names.js'

const CACHE = { tracks: 'jm-music-tracks', playlists: 'jm-music-playlists', stats: 'jm-music-stats', trash: 'jm-music-trash' }
export const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function readCache(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback } catch { return fallback }
}
function writeCache(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)) } catch {}
}

const AUDIO_EXT = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/flac': 'flac', 'audio/wav': 'wav', 'audio/webm': 'webm' }

export function audioExt(file) {
  const fromName = /\.([a-z0-9]{2,5})$/i.exec(file.name || '')?.[1]?.toLowerCase()
  return AUDIO_EXT[file.type] || fromName || 'mp3'
}

// Covers are cropped to a centered square and stored as WebP.
export async function prepareCover(blob, size = LIMITS.coverPx) {
  const bitmap = await createImageBitmap(blob)
  const side = Math.min(bitmap.width, bitmap.height)
  const out = Math.min(size, side)
  const canvas = document.createElement('canvas')
  canvas.width = out
  canvas.height = out
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out)
  const small = document.createElement('canvas')
  small.width = small.height = 1
  small.getContext('2d').drawImage(canvas, 0, 0, 1, 1)
  const [r, g, b] = small.getContext('2d').getImageData(0, 0, 1, 1).data
  bitmap.close?.()
  const webp = await new Promise(res => canvas.toBlob(res, 'image/webp', 0.86))
  return { blob: webp, color: `rgb(${r}, ${g}, ${b})` }
}

// JPEG copy of a cover for the file's own ID3 tag (players read JPEG best).
export async function jpegCover(blob, size = LIMITS.coverPx) {
  const bitmap = await createImageBitmap(blob)
  const side = Math.min(bitmap.width, bitmap.height)
  const out = Math.min(size, side)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = out
  const g = canvas.getContext('2d')
  g.imageSmoothingQuality = 'high'
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out)
  bitmap.close?.()
  const jpg = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.9))
  return { mime: 'image/jpeg', data: new Uint8Array(await jpg.arrayBuffer()) }
}

function normalizeTrack(id, v) {
  const artists = Array.isArray(v.artists) && v.artists.length ? v.artists : splitArtists(v.artist)
  return { id, ...v, artists, artist: v.artist || artists.join(', ') }
}

export class Library {
  constructor(db, storage) {
    this.db = db
    this.storage = storage
    this.raw = readCache(CACHE.tracks, {})
    this.playlistsRaw = readCache(CACHE.playlists, {})
    this.stats = readCache(CACHE.stats, {})
    this.trashRaw = readCache(CACHE.trash, {})
    this.listeners = new Set()
    this.unsubs = []
    this.loaded = Object.keys(this.raw).length > 0
    this.stopped = false
    this.rebuild()
  }

  start(gate = Promise.resolve()) {
    gate.then(() => {
      if (this.stopped) return
      const listen = (path, apply) => this.unsubs.push(onValue(ref(this.db, path), s => { apply(s.val() || {}); this.emit() }, err => console.warn('[music]', path, err)))
      listen(PATHS.tracks, v => { this.raw = v; this.loaded = true; writeCache(CACHE.tracks, v); this.rebuild() })
      listen(PATHS.playlists, v => { this.playlistsRaw = v; writeCache(CACHE.playlists, v); this.rebuild() })
      listen(PATHS.stats, v => { this.stats = v; writeCache(CACHE.stats, v) })
      listen(PATHS.trash, v => { this.trashRaw = v; writeCache(CACHE.trash, v); this.rebuild() })
    })
    return this
  }

  stop() {
    this.stopped = true
    this.unsubs.forEach(u => u())
    this.unsubs = []
  }

  rebuild() {
    this.tracks = Object.entries(this.raw).map(([id, v]) => normalizeTrack(id, v))
    this.byId = new Map(this.tracks.map(t => [t.id, t]))
    this.playlists = Object.entries(this.playlistsRaw).map(([id, v]) => ({
      id,
      name: v.name || '',
      tracks: (Array.isArray(v.tracks) ? v.tracks : Object.values(v.tracks || {})).filter(Boolean),
      updated: v.updated || 0,
    })).sort((a, b) => b.updated - a.updated)
    const map = new Map()
    for (const t of this.tracks) {
      for (const name of t.artists) {
        const key = name.toLowerCase()
        if (!map.has(key)) map.set(key, { name, tracks: [] })
        map.get(key).tracks.push(t)
      }
    }
    this.artists = [...map.values()].sort((a, b) => collator.compare(a.name, b.name))
    for (const a of this.artists) a.tracks.sort((x, y) => collator.compare(x.title, y.title))
    this.trash = Object.entries(this.trashRaw).map(([id, v]) => normalizeTrack(id, v)).sort((a, b) => (b.trashed || 0) - (a.trashed || 0))
    this.version = (this.version || 0) + 1
  }

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  emit() { this.listeners.forEach(fn => fn()) }

  get(id) { return this.byId.get(id) }

  plays(id) { return this.stats[id]?.n || 0 }

  // Seconds actually listened, summed over every play (seeks excluded).
  listened(id) { return this.stats[id]?.t || 0 }

  // Songs heard for less than RATING.trialSecs in total are still on trial:
  // shuffle always puts them first so they get judged (kept or trashed).
  onTrial(id) { return this.listened(id) < RATING.trialSecs }

  // Share of each appearance that was actually listened (t / (starts × length)),
  // smoothed toward a neutral prior so one early skip or one full play does not
  // decide a song. 0 = always skipped at once, 1 = always heard to the end.
  score(id) {
    const st = this.stats[id] || {}
    const d = this.get(id)?.duration || 0
    const starts = st.s || 0
    const heard = d ? Math.min((st.t || 0) / d, starts) : 0
    return (heard + RATING.prior * RATING.priorWeight) / (starts + RATING.priorWeight)
  }

  sorted(mode) {
    const list = [...this.tracks]
    const byTitle = (a, b) => collator.compare(a.title, b.title)
    switch (mode) {
      case 'title-desc': return list.sort((a, b) => byTitle(b, a))
      case 'artist': return list.sort((a, b) => collator.compare(a.artists[0] || '', b.artists[0] || '') || byTitle(a, b))
      case 'recent': return list.sort((a, b) => (b.added || 0) - (a.added || 0) || byTitle(a, b))
      case 'plays': return list.sort((a, b) => this.plays(b.id) - this.plays(a.id) || byTitle(a, b))
      case 'score': return list.sort((a, b) => this.score(b.id) - this.score(a.id) || this.listened(b.id) - this.listened(a.id) || byTitle(a, b))
      default: return list.sort(byTitle)
    }
  }

  titleTaken(title, exceptId = null) {
    const key = title.toLowerCase()
    return this.tracks.find(t => t.id !== exceptId && t.title.toLowerCase() === key) || null
  }

  // ---------- writes ----------
  newId() { return push(ref(this.db, PATHS.tracks)).key }

  async uploadFile(path, blob, contentType, onProgress) {
    const task = uploadBytesResumable(sref(this.storage, path), blob, {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    })
    if (onProgress) task.on('state_changed', s => onProgress(s.bytesTransferred / Math.max(1, s.totalBytes)))
    await task
    return getDownloadURL(task.snapshot.ref)
  }

  async addTrack({ file, title, artists, album = '', year = '', duration = 0, cover = null }, onProgress = () => {}) {
    if (file.size > LIMITS.audioBytes) throw new Error('too-big')
    const id = this.newId()
    const ext = audioExt(file)
    const type = file.type || (ext === 'mp3' ? 'audio/mpeg' : `audio/${ext}`)
    let coverUrl = ''
    let coverPath = ''
    let color = ''
    if (cover) {
      const c = await prepareCover(cover)
      coverPath = `${PATHS.storage}/${id}/cover.webp`
      coverUrl = await this.uploadFile(coverPath, c.blob, 'image/webp')
      color = c.color
    }
    const audioPath = `${PATHS.storage}/${id}/audio.${ext}`
    const url = await this.uploadFile(audioPath, file, type, p => onProgress(p))
    const data = {
      title,
      artist: artists.join(', '),
      artists,
      album: album || '',
      year: String(year || ''),
      duration: Math.round(duration || 0),
      size: file.size,
      mime: type,
      audioPath,
      url,
      coverPath,
      cover: coverUrl,
      color,
      added: serverTimestamp(),
    }
    await set(ref(this.db, `${PATHS.tracks}/${id}`), data)
    return id
  }

  async editTrack(id, { title, artists, album, year, cover }) {
    const patch = {}
    if (title != null) patch.title = title
    if (artists) { patch.artists = artists; patch.artist = artists.join(', ') }
    if (album != null) patch.album = album
    if (year != null) patch.year = String(year)
    if (cover) {
      const c = await prepareCover(cover)
      const coverPath = `${PATHS.storage}/${id}/cover-${Date.now().toString(36)}.webp`
      const old = this.get(id)?.coverPath
      patch.cover = await this.uploadFile(coverPath, c.blob, 'image/webp')
      patch.coverPath = coverPath
      patch.color = c.color
      if (old && old !== coverPath) deleteObject(sref(this.storage, old)).catch(() => {})
    }
    await update(ref(this.db, `${PATHS.tracks}/${id}`), patch)
  }

  // Replaces the audio with an edited copy (new path, so caches and the app's
  // offline copy refresh) and deletes the previous file.
  async replaceAudio(id, file, duration, onProgress) {
    const old = this.get(id)?.audioPath
    const ext = audioExt(file)
    const type = file.type || 'audio/mpeg'
    const audioPath = `${PATHS.storage}/${id}/audio-${Date.now().toString(36)}.${ext}`
    const url = await this.uploadFile(audioPath, file, type, onProgress)
    await update(ref(this.db, `${PATHS.tracks}/${id}`), { audioPath, url, size: file.size, mime: type, duration: Math.round(duration || 0) })
    if (old && old !== audioPath) await deleteObject(sref(this.storage, old)).catch(() => {})
  }

  // The trash keeps the record and its files, plus the playlists it was in,
  // so a restore puts everything back.
  async trashTrack(id) {
    const raw = this.raw[id]
    if (!raw) return
    const inPlaylists = this.playlists.filter(p => p.tracks.includes(id))
    const updates = {
      [`${PATHS.tracks}/${id}`]: null,
      [`${PATHS.trash}/${id}`]: { ...raw, trashed: Date.now(), playlists: inPlaylists.map(p => p.id) },
    }
    for (const p of inPlaylists) updates[`${PATHS.playlists}/${p.id}/tracks`] = p.tracks.filter(x => x !== id)
    await update(ref(this.db), updates)
  }

  async restoreTrack(id) {
    const raw = this.trashRaw[id]
    if (!raw) return
    const { trashed, playlists = [], ...track } = raw
    const updates = { [`${PATHS.trash}/${id}`]: null, [`${PATHS.tracks}/${id}`]: track }
    for (const pid of playlists) {
      const p = this.playlists.find(x => x.id === pid)
      if (p && !p.tracks.includes(id)) updates[`${PATHS.playlists}/${pid}/tracks`] = [...p.tracks, id]
    }
    await update(ref(this.db), updates)
  }

  async purgeTrack(id) {
    const t = this.trashRaw[id]
    if (!t) return
    await update(ref(this.db), { [`${PATHS.trash}/${id}`]: null, [`${PATHS.stats}/${id}`]: null })
    for (const path of [t.audioPath, t.coverPath]) {
      if (path) await deleteObject(sref(this.storage, path)).catch(() => {})
    }
  }

  countStart(id) {
    const cur = this.stats[id] || {}
    this.stats = { ...this.stats, [id]: { ...cur, s: (cur.s || 0) + 1 } }
    update(ref(this.db, `${PATHS.stats}/${id}`), { s: increment(1), last: Date.now() }).catch(() => {})
  }

  addListened(id, secs) {
    if (!(secs > 0)) return
    const cur = this.stats[id] || {}
    this.stats = { ...this.stats, [id]: { ...cur, t: (cur.t || 0) + secs } }
    update(ref(this.db, `${PATHS.stats}/${id}`), { t: increment(Math.round(secs * 10) / 10) }).catch(() => {})
  }

  countPlay(id) {
    update(ref(this.db, `${PATHS.stats}/${id}`), { n: increment(1), last: Date.now() }).catch(() => {})
  }

  // ---------- playlists ----------
  async savePlaylist(name, tracks, id = null) {
    const key = id || push(ref(this.db, PATHS.playlists)).key
    await set(ref(this.db, `${PATHS.playlists}/${key}`), { name, tracks, updated: Date.now() })
    return key
  }

  async addToPlaylist(id, trackIds) {
    const p = this.playlists.find(x => x.id === id)
    if (!p) return
    const next = [...p.tracks, ...trackIds.filter(t => !p.tracks.includes(t))]
    await update(ref(this.db, `${PATHS.playlists}/${id}`), { tracks: next, updated: Date.now() })
  }

  async renamePlaylist(id, name) {
    await update(ref(this.db, `${PATHS.playlists}/${id}`), { name, updated: Date.now() })
  }

  async setPlaylistTracks(id, tracks) {
    await update(ref(this.db, `${PATHS.playlists}/${id}`), { tracks, updated: Date.now() })
  }

  async deletePlaylist(id) {
    await remove(ref(this.db, `${PATHS.playlists}/${id}`))
  }
}
