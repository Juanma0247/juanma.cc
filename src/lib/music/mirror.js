import { artistKey } from './names.js'

const LS = { index: 'jm-music-mirror', ignored: 'jm-music-mirror-ignored', init: 'jm-music-mirror-init' }
// More changes than this at once (a moved or emptied folder, a first run with
// unknown files) are confirmed before they reach the online library.
const BULK = 5

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback } catch { return fallback }
}

const fileKey = name => artistKey(name.replace(/\.[a-z0-9]{2,5}$/i, ''))
const extOf = t => (/\.([a-z0-9]{2,5})$/i.exec(t.audioPath || '')?.[1] || 'mp3').toLowerCase()
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav' }
const safeName = title => (title || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/, '').trim()

// Two-way copy of the library in a folder the user also edits (the desktop
// app's Music folder). The file name is the song's title. Besides following
// the online list like createOfflineLibrary, it notices files the user adds
// (uploaded through hooks.upload) or deletes (moved to the online trash), and
// sends to the system recycle bin the songs trashed on another device.
// storage: ready, url(name, kind), download(url, name, kind), remove(name, kind),
//          list() -> [{ name, size }] | null, read(name), rename(from, to), recycle(name), onChange(fn)
// hooks (attach): upload(file) -> { id, url }, trash(ids), confirm(kind, names) -> bool
export function createMirrorLibrary(storage) {
  let index = readJSON(LS.index, {})
  // On the first sync, files of songs already in the online trash follow them
  // to the recycle bin instead of being uploaded again.
  let firstRun = !localStorage.getItem(LS.init)
  let trashed = []
  let ignored = new Set(readJSON(LS.ignored, []))
  let available = false
  let tracks = []
  let fresh = false
  let hooks = null
  let running = false
  let dirty = false
  let active = null
  const failed = new Set()
  // Songs uploaded from the folder that the online list has not shown yet:
  // they are not "removed elsewhere" until it does.
  const uploading = new Set()
  const listeners = new Set()

  const emit = () => listeners.forEach(fn => fn())
  const save = () => { try { localStorage.setItem(LS.index, JSON.stringify(index)) } catch {} }
  const saveIgnored = () => { try { localStorage.setItem(LS.ignored, JSON.stringify([...ignored])) } catch {} }
  const ready = Promise.resolve(storage.ready)
    .then(ok => { available = ok !== false })
    .catch(err => console.warn('[music] folder', err))

  async function dropCover(e) {
    if (e?.coverFile) await storage.remove(e.coverFile, 'cover').catch(() => {})
  }

  // Local deletions: songs this folder had that are gone now.
  async function applyLocalDeletes(present, online) {
    const gone = Object.entries(index).filter(([id, e]) => online.has(id) && !present.has(e.file.toLowerCase()))
    if (!gone.length) return new Set()
    const names = gone.map(([id]) => online.get(id).title)
    const ok = gone.length <= BULK || await hooks.confirm('delete', names)
    for (const [id, e] of gone) { await dropCover(e); delete index[id] }
    save()
    if (!ok) return new Set()
    const ids = gone.map(([id]) => id)
    await hooks.trash(ids)
    return new Set(ids)
  }

  // Songs no longer online (trashed elsewhere) go to the recycle bin.
  async function applyOnlineRemovals(online) {
    for (const [id, e] of Object.entries(index)) {
      if (online.has(id)) { uploading.delete(id); continue }
      if (uploading.has(id)) continue
      delete index[id]
      save()
      await storage.recycle(e.file).catch(err => console.warn('[music] recycle', e.file, err))
      await dropCover(e)
    }
  }

  function wantedName(t, used) {
    const base = safeName(t.title) || t.id
    const ext = extOf(t)
    for (let n = 1; ; n++) {
      const name = n === 1 ? `${base}.${ext}` : `${base} (${n}).${ext}`
      const owner = used.get(name.toLowerCase())
      if (!owner || owner === t.id) return name
    }
  }

  async function run() {
    if (running) { dirty = true; return }
    running = true
    await ready
    try {
      if (!available) return
      do {
        dirty = false
        const files = await storage.list().catch(() => null)
        if (!files) break
        const present = new Map(files.map(f => [f.name.toLowerCase(), f]))
        const online = new Map(tracks.map(t => [t.id, t]))
        const settled = fresh && hooks && tracks.length > 0

        const skip = settled ? await applyLocalDeletes(present, online) : new Set()
        if (settled) await applyOnlineRemovals(online)

        // Adopt files already named after a song (exact name first, then a
        // loose match only when it is unambiguous: "Run away" is not "Runaway"),
        // then keep names in step with titles.
        const claimed = new Set(Object.values(index).map(e => e.file.toLowerCase()))
        const free = files.filter(f => !claimed.has(f.name.toLowerCase()))
        const byBase = new Map(free.map(f => [f.name.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase(), f]))
        const adopt = (t, f) => {
          index[t.id] = { file: f.name, url: t.url, cover: '', coverFile: '', size: f.size }
          claimed.add(f.name.toLowerCase())
        }
        const orphans = tracks.filter(t => !index[t.id] && !skip.has(t.id) && t.url)
        for (const t of orphans) {
          const f = byBase.get(safeName(t.title).toLowerCase())
          if (f && !claimed.has(f.name.toLowerCase())) adopt(t, f)
        }
        const count = list => list.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map())
        const looseFiles = free.filter(f => !claimed.has(f.name.toLowerCase()))
        const fileKeys = count(looseFiles.map(f => fileKey(f.name)))
        const looseTracks = orphans.filter(t => !index[t.id])
        const trackKeys = count(looseTracks.map(t => artistKey(t.title)))
        for (const t of looseTracks) {
          const k = artistKey(t.title)
          if (fileKeys.get(k) !== 1 || trackKeys.get(k) !== 1) continue
          adopt(t, looseFiles.find(f => fileKey(f.name) === k))
        }
        const used = new Map(Object.entries(index).map(([id, e]) => [e.file.toLowerCase(), id]))
        for (const t of tracks) {
          const e = index[t.id]
          if (!e) continue
          const want = wantedName(t, used)
          if (want === e.file || present.has(want.toLowerCase()) && want.toLowerCase() !== e.file.toLowerCase()) continue
          try {
            await storage.rename(e.file, want)
            used.delete(e.file.toLowerCase())
            used.set(want.toLowerCase(), t.id)
            e.file = want
          } catch (err) { console.warn('[music] rename', e.file, err) }
        }
        save()

        const todo = tracks.filter(t => {
          const e = index[t.id]
          return t.url && !skip.has(t.id) && (!e || e.url !== t.url || (t.cover || '') !== e.cover)
        })
        for (let i = 0; i < todo.length; i++) {
          if (dirty) break
          if (typeof navigator !== 'undefined' && navigator.onLine === false) break
          const t = todo[i]
          active = { i: i + 1, n: todo.length }
          emit()
          try {
            let e = index[t.id]
            if (!e || e.url !== t.url) {
              const file = e?.file || wantedName(t, used)
              await storage.download(t.url, file, 'audio')
              used.set(file.toLowerCase(), t.id)
              e = index[t.id] = { ...(e || { cover: '', coverFile: '' }), file, url: t.url, size: t.size || 0 }
            }
            if ((t.cover || '') !== e.cover) {
              const name = `${t.id}-${Date.now().toString(36)}.webp`
              if (t.cover) await storage.download(t.cover, name, 'cover')
              await dropCover(e)
              e.coverFile = t.cover ? name : ''
              e.cover = t.cover || ''
            }
            save()
          } catch (err) { console.warn('[music] download', t.title, err) }
          emit()
        }
        active = null

        // Files the user added: uploaded, and completed later if data is missing.
        if (settled && !dirty) {
          const known = new Set(Object.values(index).map(e => e.file.toLowerCase()))
          const now = await storage.list().catch(() => null) || []
          let added = now.filter(f => !known.has(f.name.toLowerCase()) && !ignored.has(f.name) && !failed.has(f.name))
          if (firstRun) {
            const gone = new Set(trashed.map(t => safeName(t.title).toLowerCase()))
            for (const f of added.filter(f => gone.has(f.name.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase()))) {
              await storage.recycle(f.name).catch(err => console.warn('[music] recycle', f.name, err))
            }
            added = added.filter(f => !gone.has(f.name.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase()))
            firstRun = false
            try { localStorage.setItem(LS.init, '1') } catch {}
          }
          if (added.length) {
            const ok = added.length <= BULK || await hooks.confirm('add', added.map(f => f.name))
            if (!ok) {
              added.forEach(f => ignored.add(f.name))
              saveIgnored()
            } else {
              for (const f of added) {
                active = { i: added.indexOf(f) + 1, n: added.length, upload: true }
                emit()
                try {
                  const bytes = await storage.read(f.name)
                  const res = await hooks.upload(new File([bytes], f.name, { type: MIME[extOf({ audioPath: f.name })] || '' }))
                  uploading.add(res.id)
                  index[res.id] = { file: f.name, url: res.url, cover: '', coverFile: '', size: f.size }
                  save()
                } catch (err) {
                  failed.add(f.name)
                  console.warn('[music] upload', f.name, err)
                }
              }
              active = null
            }
          }
        }
      } while (dirty)
    } finally {
      active = null
      running = false
      emit()
    }
  }

  storage.onChange?.(() => run())

  const local = id => index[id] && available
  return {
    mirror: true,
    isLocal: id => !!local(id),
    async src(t) {
      await ready
      return local(t.id) && index[t.id].url === t.url ? storage.url(index[t.id].file, 'audio') : t.url
    },
    coverSrc(t) {
      const e = index[t.id]
      return e?.coverFile && available && e.cover === (t.cover || '') ? storage.url(e.coverFile, 'cover') : t.cover
    },
    sync(list, opts = {}) {
      tracks = list
      trashed = opts.trash || trashed
      fresh = fresh || !!opts.fresh
      run()
    },
    attach(h) { hooks = h; run() },
    status: () => ({ local: tracks.filter(t => index[t.id]).length, active, waiting: false }),
    bytes: () => Object.values(index).reduce((s, e) => s + (e.size || 0), 0),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  }
}
