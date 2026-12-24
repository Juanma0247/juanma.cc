import { RATING, PLAYBACK } from './config.js'

const LS_KEY = 'jm-music-player'

function shuffled(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Wraps navigator.mediaSession; the app passes a native plugin with the same shape.
// Weighted shuffle (Efraimidis-Spirakis): each song draws key = u^(1/w), so
// well rated songs tend to come first while any song can still lead. Songs on
// trial (under 30 s heard in total) always go first, shuffled among themselves.
export function smartShuffle(list, library) {
  if (!library?.score) return shuffled(list)
  const trial = []
  const rest = []
  for (const id of list) (RATING.trialFirst && library.onTrial(id) ? trial : rest).push(id)
  const keyed = rest.map(id => [id, Math.random() ** (1 / Math.exp(RATING.spread * library.score(id)))])
  keyed.sort((a, b) => b[1] - a[1])
  return [...shuffled(trial), ...keyed.map(k => k[0])]
}

export function webMediaSession() {
  const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : null
  if (!ms) return null
  return {
    setMetadata: m => { ms.metadata = new MediaMetadata(m) },
    setPlaybackState: ({ playbackState }) => { ms.playbackState = playbackState },
    setActionHandler: ({ action }, fn) => { try { ms.setActionHandler(action, fn) } catch {} },
    setPositionState: s => { try { ms.setPositionState(s) } catch {} },
  }
}

export class Player {
  constructor({ library, resolveSrc = t => t.url, resolveCover = t => t.cover, mediaSession = webMediaSession() }) {
    this.library = library
    this.resolveSrc = resolveSrc
    this.resolveCover = resolveCover
    this.ms = mediaSession
    this.audio = new Audio()
    this.audio.preload = 'auto'
    this.listeners = new Set()
    this.queue = []
    this.backup = null
    this.index = -1
    this.manualAhead = 0
    this.shuffle = false
    this.repeat = 'off'
    this.label = ''
    this.counted = false
    this.started = false
    this.trackedId = null
    this.loose = new Set()
    this.lastPos = null
    this.pendingSecs = 0
    this.sleepAt = 0
    this.sleepEndOfTrack = false
    this.sleepTimer = 0
    this.lastSave = 0
    this.loadSeq = 0
    this.switching = false
    this.loadAutoplay = false
    this.pending = null
    this.restore()
    this.bind()
  }

  // ---------- state ----------
  // Trashed songs are playable only when asked for from the trash (`loose`), so
  // they never sneak back into regular queues.
  lookup(id) {
    return this.library.get(id) || (this.loose.has(id) ? this.library.trash.find(t => t.id === id) : undefined)
  }

  isTrashed(id) { return !this.library.get(id) && !!this.lookup(id) }

  get current() { return this.lookup(this.queue[this.index]) || null }
  get playing() { return this.switching ? this.loadAutoplay : !this.audio.paused && !this.audio.ended }
  // While a new track is being resolved the old audio may still run: its time
  // must not leak into the new track (saved position, listening stats).
  get position() { return this.switching ? 0 : this.audio.currentTime || 0 }
  get duration() { return Number.isFinite(this.audio.duration) ? this.audio.duration : (this.current?.duration || 0) }

  mix(ids) { return smartShuffle(ids, this.library) }

  // Adds the seconds really played since the last check; jumps (seeks, track
  // loads) are ignored so only listening time counts.
  track(flush = false) {
    const t = this.position
    const id = this.trackedId
    if (id && this.lastPos != null) {
      const dt = t - this.lastPos
      if (dt > 0 && dt < 2) this.pendingSecs += dt
    }
    this.lastPos = t
    if (id && this.pendingSecs > 0 && (flush || this.pendingSecs >= 30)) {
      this.library.addListened(id, this.pendingSecs)
      this.pendingSecs = 0
    }
  }

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  emit(kind = 'state') { this.listeners.forEach(fn => fn(kind)) }

  save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        queue: this.queue, backup: this.backup, index: this.index, manualAhead: this.manualAhead,
        shuffle: this.shuffle, repeat: this.repeat, label: this.label,
        position: this.position, positionId: this.queue[this.index] ?? null,
      }))
    } catch {}
  }

  restore() {
    let s = null
    try { s = JSON.parse(localStorage.getItem(LS_KEY) || 'null') } catch {}
    if (!s) return
    this.queue = Array.isArray(s.queue) ? s.queue : []
    this.backup = Array.isArray(s.backup) ? s.backup : null
    this.index = Number.isInteger(s.index) ? s.index : -1
    this.manualAhead = s.manualAhead || 0
    this.shuffle = !!s.shuffle
    this.repeat = ['off', 'all', 'one'].includes(s.repeat) ? s.repeat : 'off'
    this.label = s.label || ''
    const id = this.queue[this.index]
    if (id && s.position && (s.positionId == null || s.positionId === id)) this.pending = { id, position: s.position }
  }

  // The saved position belongs to one song only, and is used once.
  takePending() {
    const p = this.pending
    this.pending = null
    return p && p.id === this.queue[this.index] ? p.position : 0
  }

  // Drops ids that no longer exist once the library is known (deleted here,
  // on another device or from the synced folder).
  prune() {
    if (!this.library.loaded) return
    const gone = [...new Set([...this.queue, ...(this.backup || [])])].filter(id => !this.lookup(id))
    if (gone.length) this.drop(gone)
    else this.emit()
  }

  // Removes songs from the queue. If the current one goes, the next one takes
  // its place from the start: playing if asked (a local delete) or if the
  // removed one was playing.
  drop(ids, { autoplay = null } = {}) {
    const gone = new Set(ids)
    const keep = id => !gone.has(id)
    const curId = this.queue[this.index]
    const wasPlaying = this.playing
    const before = this.queue.slice(0, Math.max(0, this.index)).filter(keep).length
    const ahead = this.queue.slice(this.index + 1, this.index + 1 + this.manualAhead).filter(keep).length
    this.queue = this.queue.filter(keep)
    if (this.backup) this.backup = this.backup.filter(keep)
    if (!curId || !gone.has(curId)) {
      this.index = curId ? this.queue.indexOf(curId) : Math.min(this.index, this.queue.length - 1)
      this.manualAhead = ahead
      this.save()
      this.emit()
      return
    }
    const play = autoplay ?? wasPlaying
    this.manualAhead = Math.max(0, ahead - 1)
    this.pending = null
    if (before < this.queue.length) this.index = before
    else if (this.queue.length) {
      if (this.shuffle && this.repeat === 'all') this.queue = this.mix(this.queue)
      this.index = 0
    } else this.index = -1
    if (this.index < 0 && play) {
      const all = this.library.sorted('title').map(t => t.id).filter(keep)
      if (all.length) { this.playList(all, this.shuffle ? -1 : 0, { label: '' }); return }
    }
    if (this.primed || play) this.load(play)
    else { this.save(); this.emit() }
  }

  bind() {
    const a = this.audio
    a.addEventListener('ended', () => this.onEnded())
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) this.track(true) })
    a.addEventListener('play', () => {
      if (this.current && !this.started) { this.started = true; this.library.countStart(this.current.id) }
      this.lastPos = this.position
      this.updateSessionState(); this.emit()
    })
    a.addEventListener('pause', () => {
      if (this.switching) return
      this.track(true); this.lastPos = null; this.updateSessionState(); this.save(); this.emit()
    })
    a.addEventListener('seeking', () => { this.track(); this.lastPos = null })
    a.addEventListener('seeked', () => { this.lastPos = this.position })
    a.addEventListener('loadedmetadata', () => { this.updatePosition(); this.emit('time') })
    a.addEventListener('timeupdate', () => {
      if (this.switching) return
      if (!a.paused) this.track()
      const t = this.position
      if (!this.counted && this.current && (t > PLAYBACK.countSecs || t > this.duration / 2)) {
        this.counted = true
        this.library.countPlay(this.current.id)
      }
      const now = Date.now()
      if (now - this.lastSave > 5000) { this.lastSave = now; this.save(); this.updatePosition() }
      this.emit('time')
    })
    a.addEventListener('error', () => {
      if (!this.current) return
      if (this.fallbackTried !== this.current.id && this.current.url && a.src !== this.current.url) {
        this.fallbackTried = this.current.id
        const pos = a.currentTime
        a.src = this.current.url
        a.currentTime = pos
        a.play().catch(() => {})
        return
      }
      this.emit('error')
    })
    const ms = this.ms
    if (ms) {
      ms.setActionHandler({ action: 'play' }, () => this.play())
      ms.setActionHandler({ action: 'pause' }, () => this.pause())
      ms.setActionHandler({ action: 'nexttrack' }, () => this.next())
      ms.setActionHandler({ action: 'previoustrack' }, () => this.prev())
      ms.setActionHandler({ action: 'seekto' }, d => { if (d?.seekTime != null) this.seek(d.seekTime) })
      ms.setActionHandler({ action: 'seekforward' }, d => this.seek(this.position + (d?.seekOffset || 10)))
      ms.setActionHandler({ action: 'seekbackward' }, d => this.seek(this.position - (d?.seekOffset || 10)))
      ms.setActionHandler({ action: 'stop' }, () => this.pause())
    }
  }

  // ---------- media session ----------
  updateSessionMeta() {
    const t = this.current
    if (!this.ms || !t) return
    const cover = t.cover || ''
    try {
      this.ms.setMetadata({
        title: t.title,
        artist: t.artist,
        artwork: cover ? [{ src: cover, sizes: '800x800', type: 'image/webp' }] : [],
      })
    } catch {}
  }

  updateSessionState() {
    if (!this.ms) return
    try { this.ms.setPlaybackState({ playbackState: this.current ? (this.playing ? 'playing' : 'paused') : 'none' }) } catch {}
    this.updatePosition()
  }

  updatePosition() {
    const d = this.duration
    if (!this.ms || !d) return
    try { this.ms.setPositionState({ duration: d, position: Math.min(this.position, d), playbackRate: this.audio.playbackRate || 1 }) } catch {}
  }

  // ---------- loading ----------
  async load(autoplay, position = 0) {
    const seq = ++this.loadSeq
    const t = this.current
    this.track(true)
    this.trackedId = t?.id || null
    this.lastPos = null
    this.started = false
    this.counted = false
    this.fallbackTried = null
    if (!t) {
      this.switching = false
      this.audio.pause()
      this.audio.removeAttribute('src')
      this.audio.load()
      this.updateSessionState(); this.save(); this.emit('track')
      return
    }
    this.switching = true
    this.loadAutoplay = autoplay
    let src
    try { src = await this.resolveSrc(t) } catch { src = t.url }
    if (seq !== this.loadSeq) return
    autoplay = this.loadAutoplay
    if (!autoplay) this.audio.pause()
    this.audio.src = src
    this.switching = false
    if (position > 0) {
      const apply = () => { if (seq === this.loadSeq) this.audio.currentTime = position }
      if (this.audio.readyState >= 1) apply()
      else this.audio.addEventListener('loadedmetadata', apply, { once: true })
    }
    this.updateSessionMeta()
    this.updateSessionState()
    this.save()
    this.emit('track')
    if (autoplay) {
      try { await this.audio.play() } catch (err) { if (err?.name !== 'AbortError' && seq === this.loadSeq) this.emit('error') }
    }
  }

  // Called once the library is known, to show the last track paused where it was.
  prime() {
    this.prune()
    if (this.primed) return
    this.primed = true
    if (this.current && !this.audio.src) this.load(false, this.takePending())
  }

  // ---------- controls ----------
  playList(ids, start = 0, { label = '', shuffle = null } = {}) {
    if (!ids.length) return
    const startId = ids[Math.max(0, start)] ?? ids[0]
    if (shuffle != null) this.shuffle = shuffle
    this.backup = [...ids]
    this.manualAhead = 0
    this.label = label
    if (this.shuffle) {
      const rest = this.mix(ids.filter(id => id !== startId))
      this.queue = start < 0 ? this.mix(ids) : [startId, ...rest]
    } else {
      this.queue = [...ids]
    }
    this.index = this.shuffle ? 0 : Math.max(0, start)
    this.load(true)
  }

  playTrashed(id, label = '') {
    this.loose.add(id)
    this.playList([id], 0, { label })
  }

  playTrack(id, context = null, label = '') {
    const list = context && context.includes(id) ? context : [id]
    this.playList(list, list.indexOf(id), { label })
  }

  play() {
    if (!this.current) {
      const all = this.library.sorted('title').map(t => t.id)
      if (all.length) this.playList(all, this.shuffle ? -1 : 0)
      return
    }
    if (this.switching) { this.loadAutoplay = true; this.emit(); return }
    if (!this.audio.src) { this.load(true, this.takePending()); return }
    this.audio.play().catch(() => {})
  }

  pause() {
    if (this.switching) { this.loadAutoplay = false; this.emit() }
    this.audio.pause()
  }

  toggle() { this.playing ? this.pause() : this.play() }

  seek(sec) {
    const d = this.duration
    this.audio.currentTime = Math.max(0, Math.min(d ? d - 0.25 : sec, sec))
    this.updatePosition()
    this.emit('time')
  }

  next(auto = false) {
    if (!this.queue.length) return
    if (this.manualAhead > 0) this.manualAhead--
    if (this.index < this.queue.length - 1) { this.index++; this.load(true); return }
    if (this.repeat === 'all') {
      if (this.shuffle && this.backup) this.queue = this.mix(this.backup)
      this.index = 0
      this.load(true)
      return
    }
    if (auto) { this.pause(); this.seek(0); return }
    this.index = 0
    this.load(false)
  }

  prev() {
    if (this.position > 3 || this.index <= 0) { this.seek(0); if (!this.playing) this.play(); return }
    this.index--
    this.load(true)
  }

  jump(i) {
    if (i < 0 || i >= this.queue.length) return
    this.manualAhead = Math.max(0, this.manualAhead - Math.max(0, i - this.index))
    this.index = i
    this.load(true)
  }

  onEnded() {
    if (this.sleepEndOfTrack) { this.setSleep(0); this.seek(0); return }
    if (this.repeat === 'one') { this.seek(0); this.audio.play().catch(() => {}); return }
    this.next(true)
  }

  setShuffle(on) {
    on = !!on
    if (on === this.shuffle) return
    this.shuffle = on
    const cur = this.queue[this.index]
    if (on) {
      if (!this.backup) this.backup = [...this.queue]
      const before = this.queue.slice(0, this.index + 1)
      const after = this.mix(this.queue.slice(this.index + 1))
      this.queue = [...before, ...after]
    } else if (this.backup) {
      const manual = this.queue.slice(this.index + 1, this.index + 1 + this.manualAhead)
      const base = this.backup.filter(id => !manual.includes(id))
      let i = base.indexOf(cur)
      if (i < 0) { base.unshift(cur); i = 0 }
      base.splice(i + 1, 0, ...manual)
      this.queue = base
      this.index = i
    }
    this.save()
    this.emit()
  }

  cycleRepeat() {
    this.repeat = this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off'
    this.save()
    this.emit()
  }

  // ---------- queue edits ----------
  playNext(ids) {
    ids = [].concat(ids)
    if (!this.current) { this.playList(ids, 0, { label: '' }); return }
    this.queue.splice(this.index + 1, 0, ...ids)
    this.manualAhead += ids.length
    this.save()
    this.emit()
  }

  addToQueue(ids) {
    ids = [].concat(ids)
    if (!this.current) { this.playList(ids, 0, { label: '' }); return }
    this.queue.splice(this.index + 1 + this.manualAhead, 0, ...ids)
    this.manualAhead += ids.length
    this.save()
    this.emit()
  }

  removeAt(i) {
    if (i === this.index || i < 0 || i >= this.queue.length) return
    if (i > this.index && i <= this.index + this.manualAhead) this.manualAhead--
    this.queue.splice(i, 1)
    if (i < this.index) this.index--
    this.save()
    this.emit()
  }

  move(from, to) {
    if (from === to || from < 0 || to < 0 || from >= this.queue.length || to >= this.queue.length) return
    const cur = this.queue[this.index]
    const [id] = this.queue.splice(from, 1)
    this.queue.splice(to, 0, id)
    this.index = this.queue.indexOf(cur)
    this.save()
    this.emit()
  }

  clearUpcoming() {
    this.queue = this.queue.slice(0, this.index + 1)
    this.manualAhead = 0
    this.save()
    this.emit()
  }

  // ---------- sleep timer ----------
  setSleep(minutes) {
    clearTimeout(this.sleepTimer)
    this.sleepEndOfTrack = minutes === 'track'
    this.sleepAt = typeof minutes === 'number' && minutes > 0 ? Date.now() + minutes * 60000 : 0
    if (this.sleepAt) this.sleepTimer = setTimeout(() => { this.pause(); this.sleepAt = 0; this.emit() }, minutes * 60000)
    this.emit()
  }
}
