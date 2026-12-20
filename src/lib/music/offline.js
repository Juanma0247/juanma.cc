const LS = { index: 'jm-music-local', wifi: 'jm-music-wifi-only' }

function readIndex() {
  try { return JSON.parse(localStorage.getItem(LS.index) || '{}') || {} } catch { return {} }
}

// Keeps a copy of every song (and its cover) on the device, so the library
// plays offline; downloads follow the online list on each change. The host
// supplies only the file storage:
//   ready              Promise<boolean>, false when local storage is unusable
//   url(name)          address the <audio>/<img> elements can load
//   download(url, name), remove(name)
//   network            optional { wifi, canDownload(wifiOnly), onChange(fn) };
//                      with wifi: true the "Wi-Fi only" setting is offered
export function createOfflineLibrary(storage) {
  let index = readIndex()
  let available = false
  let tracks = []
  let running = false
  let dirty = false
  let active = null
  let waiting = false
  const network = storage.network ?? {}
  let wifiOnly = !!network.wifi && localStorage.getItem(LS.wifi) !== '0'
  const listeners = new Set()

  const emit = () => listeners.forEach(fn => fn())
  const save = () => { try { localStorage.setItem(LS.index, JSON.stringify(index)) } catch {} }
  const ready = Promise.resolve(storage.ready)
    .then(ok => { available = ok !== false })
    .catch(err => console.warn('[music] storage', err))

  const canDownload = async () => {
    if (network.canDownload) return network.canDownload(wifiOnly).catch(() => true)
    return typeof navigator === 'undefined' || navigator.onLine !== false
  }

  async function remove(id) {
    const e = index[id]
    delete index[id]
    save()
    for (const name of [e?.file, e?.coverFile]) {
      if (name) await storage.remove(name).catch(() => {})
    }
  }

  async function download(t) {
    const ext = (/\.([a-z0-9]{2,5})$/i.exec(t.audioPath || '')?.[1] || 'mp3').toLowerCase()
    const file = `${t.id}.${ext}`
    const prev = index[t.id]
    if (!prev || prev.url !== t.url) await storage.download(t.url, file)
    let coverFile = prev?.coverFile || ''
    if (t.cover && (!prev || prev.cover !== t.cover)) {
      const name = `${t.id}-${Date.now().toString(36)}.webp`
      try {
        await storage.download(t.cover, name)
        if (coverFile && coverFile !== name) storage.remove(coverFile).catch(() => {})
        coverFile = name
      } catch (err) { console.warn('[music] cover', err) }
    }
    index[t.id] = { file, url: t.url, cover: t.cover || '', coverFile, size: t.size || 0 }
    save()
  }

  async function run() {
    if (running) { dirty = true; return }
    running = true
    await ready
    try {
      if (!available) return
      do {
        dirty = false
        const ids = new Set(tracks.map(t => t.id))
        for (const id of Object.keys(index)) if (!ids.has(id)) await remove(id)
        const todo = tracks.filter(t => {
          const e = index[t.id]
          return t.url && (!e || e.url !== t.url || (t.cover || '') !== e.cover)
        })
        for (let i = 0; i < todo.length; i++) {
          if (dirty) break
          if (!(await canDownload())) { waiting = true; break }
          waiting = false
          active = { i: i + 1, n: todo.length }
          emit()
          try { await download(todo[i]) } catch (err) { console.warn('[music] download', todo[i].title, err) }
          emit()
        }
      } while (dirty)
    } finally {
      active = null
      running = false
      emit()
    }
  }

  network.onChange?.(() => { if (tracks.length) run() })

  const api = {
    isLocal: id => !!index[id] && available,
    async src(t) {
      await ready
      return index[t.id] && available ? storage.url(index[t.id].file) : t.url
    },
    coverSrc(t) {
      const e = index[t.id]
      return e?.coverFile && available && e.cover === (t.cover || '') ? storage.url(e.coverFile) : t.cover
    },
    sync(list) {
      tracks = list
      run()
    },
    status: () => ({ local: tracks.filter(t => index[t.id]).length, active, waiting }),
    bytes: () => Object.values(index).reduce((s, e) => s + (e.size || 0), 0),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  }
  if (network.wifi) {
    Object.defineProperty(api, 'wifiOnly', { get: () => wifiOnly, enumerable: true })
    api.setWifiOnly = v => {
      wifiOnly = !!v
      localStorage.setItem(LS.wifi, wifiOnly ? '1' : '0')
      run()
    }
  }
  return api
}
