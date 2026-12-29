import { icon } from './icons.js'
import { creditLabel } from './credits.js'

// The player as it is seen (bottom bar, full screen, menus, volume, queue
// dragging), shared by the Space tool (ui.js) and the public page (public.js):
// one design and one behaviour. No Firebase here.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const fmtTime = sec => {
  sec = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
export const fmtSize = b => b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`

export function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}

export const MINI = `
      <div class="mu-mini" data-mini hidden>
        <div class="mu-mini__bar"><span data-mini-progress></span></div>
        <button class="mu-mini__open" data-act="open-full" data-t-aria-label="open">
          <span class="mu-cover mu-cover--sm" data-mini-cover></span>
          <span class="mu-mini__text"><b data-mini-title></b><small data-mini-artist></small></span>
        </button>
        <div class="mu-mini__wide">
          <span class="mu-time" data-mini-pos>0:00</span>
          <input type="range" class="mu-range" min="0" max="1000" value="0" data-mini-seek data-t-aria-label="play" />
          <span class="mu-time" data-mini-dur>0:00</span>
        </div>
        <button class="nt-icon mu-only-wide" data-act="shuffle" data-t-title="shuffle">${icon('shuffle')}</button>
        <button class="nt-icon mu-only-wide" data-act="prev" data-t-title="prev">${icon('prev')}</button>
        <button class="nt-icon mu-mini__play" data-act="toggle" data-t-title="play">${icon('play')}</button>
        <button class="nt-icon" data-act="next" data-t-title="next">${icon('next')}</button>
        <button class="nt-icon mu-only-wide" data-act="repeat" data-t-title="repeat">${icon('repeat')}</button>
        <div class="mu-volume mu-only-wide"><button class="nt-icon" data-act="mute" data-t-title="mute" data-vol-icon>${icon('volume')}</button><input type="range" class="mu-range" min="0" max="100" data-volume data-t-aria-label="volume" /></div>
      </div>
`

export const FULL = `
    <section class="mu-full" data-full hidden aria-modal="true" role="dialog">
      <div class="mu-full__bg" data-full-bg></div>
      <div class="mu-full__inner">
        <header class="mu-full__head">
          <button class="nt-icon" data-act="close-full" data-t-title="collapse">${icon('chevronDown')}</button>
          <span class="mu-full__from" data-full-from></span>
          <button class="nt-icon" data-act="menu-current" data-t-title="more">${icon('more')}</button>
        </header>
        <div class="mu-full__art" data-full-art><span class="mu-cover mu-cover--xl" data-full-cover></span></div>
        <div class="mu-full__meta">
          <h2 data-full-title></h2>
          <p class="mu-full__by"><button class="mu-full__artist" data-act="full-artist" data-full-artist></button><span data-full-score></span></p>
          <a class="mu-original" data-full-original target="_blank" rel="noopener" hidden></a>
        </div>
        <div class="mu-full__seek">
          <input type="range" class="mu-range" min="0" max="1000" value="0" data-full-seek data-t-aria-label="play" />
          <div class="mu-full__times"><span data-full-pos>0:00</span><span data-full-dur>0:00</span></div>
        </div>
        <div class="mu-full__controls">
          <button class="nt-icon" data-act="shuffle" data-t-title="shuffle">${icon('shuffle')}</button>
          <button class="nt-icon mu-big" data-act="prev" data-t-title="prev">${icon('prev')}</button>
          <button class="mu-play" data-act="toggle" data-t-title="play">${icon('play')}</button>
          <button class="nt-icon mu-big" data-act="next" data-t-title="next">${icon('next')}</button>
          <button class="nt-icon" data-act="repeat" data-t-title="repeat">${icon('repeat')}</button>
        </div>
        <div class="mu-full__extra">
          <button class="nt-icon" data-act="sleep" data-t-title="sleep">${icon('moon')}</button>
          <span class="mu-full__sleep" data-full-sleep></span>
          <button class="mu-upnext" data-act="full-queue" data-full-next hidden></button>
          <div class="mu-volume mu-full__volume"><button class="nt-icon" data-act="mute" data-t-title="mute" data-vol-icon>${icon('volume')}</button><input type="range" class="mu-range" min="0" max="100" data-volume data-t-aria-label="volume" /></div>
        </div>
      </div>
    </section>
    <div class="mu-scrim" data-scrim hidden></div>
    <div class="mu-menu" data-menu hidden role="menu"></div>
    <div class="mu-toast" data-toast hidden></div>
    <span class="nt-sr" aria-live="polite" data-live></span>
`

// `coverSrc(track)` gives the picture of a song and `autoOpen()` says whether the
// full player may open by itself with the song in progress.
export function createView({ root, player, library, t, coverSrc, autoOpen = () => false }) {
  const $ = sel => root.querySelector(sel)
  const wide = window.matchMedia('(min-width: 60rem)')
  const els = { mini: $('[data-mini]'), full: $('[data-full]'), menu: $('[data-menu]'), scrim: $('[data-scrim]'), toast: $('[data-toast]') }
  let fullOpen = false

  function applyLabels(scope = root) {
    scope.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    scope.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
    scope.querySelectorAll('[data-t-placeholder]').forEach(el => { el.placeholder = t(el.dataset.tPlaceholder) })
    scope.querySelectorAll('[data-t-aria-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.tAriaLabel)) })
  }

  let toastTimer = 0
  function toast(msg) {
    els.toast.textContent = msg
    els.toast.hidden = false
    $('[data-live]').textContent = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { els.toast.hidden = true }, 2600)
  }

  function cover(track, size = 'sm') {
    const src = track && coverSrc(track)
    const bg = track?.color ? ` style="--c:${esc(track.color)}"` : ''
    const letter = esc((track?.title || '♪')[0])
    return `<span class="mu-cover mu-cover--${size}"${bg}>${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}<i>${letter}</i></span>`
  }

  function scoreTag(id) {
    const v = library.score(id)
    return `<em class="mu-score" style="--s:${Math.round(v * 100)}%">${v.toFixed(2)}</em>`
  }

  // ---------- player chrome ----------
  function renderPlayer() {
    const tr = player.current
    els.mini.hidden = !tr
    root.classList.toggle('mu--has-mini', !!tr)
    const playing = player.playing
    root.querySelectorAll('[data-act="toggle"]').forEach(b => {
      b.innerHTML = icon(playing ? 'pause' : 'play')
      b.title = t(playing ? 'pause' : 'play')
      b.setAttribute('aria-label', b.title)
    })
    root.querySelectorAll('[data-act="shuffle"]').forEach(b => b.classList.toggle('is-on', player.shuffle))
    root.querySelectorAll('[data-act="repeat"]').forEach(b => {
      b.classList.toggle('is-on', player.repeat !== 'off')
      b.innerHTML = icon(player.repeat === 'one' ? 'repeatOne' : 'repeat')
      b.title = t(player.repeat === 'one' ? 'repeatOne' : player.repeat === 'all' ? 'repeatAll' : 'repeatOff')
    })
    if (!tr) { closeFull(); return }
    if (els.mini.dataset.id !== tr.id) {
      els.mini.dataset.id = tr.id
      $('[data-mini-cover]').outerHTML = cover(tr).replace('class="mu-cover', 'data-mini-cover class="mu-cover')
      $('[data-mini-title]').textContent = tr.title
      $('[data-mini-artist]').textContent = tr.artist
      $('[data-full-cover]').outerHTML = cover(tr, 'xl').replace('class="mu-cover', 'data-full-cover class="mu-cover')
      $('[data-full-title]').textContent = tr.title
      $('[data-full-artist]').textContent = tr.artist
      $('[data-full-bg]').style.setProperty('--c', tr.color || 'var(--nt-primary)')
      root.querySelectorAll('.mu-row.is-current').forEach(r => r.classList.remove('is-current'))
      root.querySelectorAll(`.mu-row[data-id="${tr.id}"]`).forEach(r => r.classList.add('is-current'))
    }
    $('[data-full-from]').textContent = player.label ? t('playingFrom', { name: player.label }) : ''
    $('[data-full-score]').innerHTML = scoreTag(tr.id)
    renderOriginal(tr)
    renderUpNext()
    const sl = $('[data-full-sleep]')
    sl.textContent = player.sleepEndOfTrack ? t('sleepAtEnd') : player.sleepAt ? t('sleepIn', { n: Math.max(1, Math.round((player.sleepAt - Date.now()) / 60000)) }) : ''
    root.querySelector('[data-act="sleep"]').classList.toggle('is-on', !!(player.sleepAt || player.sleepEndOfTrack))
    renderTime()
    if (!autoOpened && autoOpen()) { autoOpened = true; openFull(true) }
  }

  // Credit to the author: always one tap away from the original.
  function renderOriginal(tr) {
    const a = $('[data-full-original]')
    const c = tr.credit
    a.hidden = !c?.url
    if (!c?.url) return
    a.href = c.url
    a.innerHTML = `${icon('external')}<span><b>${esc(t(creditLabel(c)))}</b><small>${esc(c.holder || '')}</small></span>`
  }

  // The song that will play after the current one, if any.
  function upNextTrack() {
    const q = player.queue
    if (player.repeat === 'one') return player.current
    const id = player.index < q.length - 1 ? q[player.index + 1] : player.repeat === 'all' && !player.shuffle ? q[0] : null
    return id ? library.get(id) : null
  }

  function renderUpNext() {
    const box = $('[data-full-next]')
    const nx = upNextTrack()
    box.hidden = !nx
    if (!nx) { box.dataset.id = ''; return }
    if (box.dataset.id === nx.id) return
    box.dataset.id = nx.id
    box.title = `${t('upNext')}: ${nx.title}`
    box.setAttribute('aria-label', box.title)
    box.innerHTML = `${cover(nx, 'xs')}<span class="mu-upnext__text"><small>${t('upNext')}</small><b>${esc(nx.title)}</b></span>`
  }

  const fillRange = input => input.style.setProperty('--p', `${(input.value / (input.max || 100)) * 100}%`)

  let autoOpened = false
  let seeking = false
  function renderTime() {
    const d = player.duration
    const p = player.position
    const ratio = d ? p / d : 0
    $('[data-mini-progress]').style.width = `${ratio * 100}%`
    if (seeking) return
    for (const sel of ['[data-full-seek]', '[data-mini-seek]']) {
      const input = $(sel)
      input.value = Math.round(ratio * 1000)
      fillRange(input)
    }
    $('[data-full-pos]').textContent = fmtTime(p)
    $('[data-full-dur]').textContent = fmtTime(d)
    $('[data-mini-pos]').textContent = fmtTime(p)
    $('[data-mini-dur]').textContent = fmtTime(d)
  }

  function openFull(instant = false) {
    if (!player.current) return
    fullOpen = true
    els.full.hidden = false
    if (instant) {
      els.full.classList.add('is-instant', 'is-open')
      requestAnimationFrame(() => requestAnimationFrame(() => els.full.classList.remove('is-instant')))
      return
    }
    requestAnimationFrame(() => els.full.classList.add('is-open'))
  }

  function closeFull() {
    if (!fullOpen) return
    fullOpen = false
    els.full.classList.remove('is-open')
    els.full.style.transform = ''
    setTimeout(() => { if (!fullOpen) els.full.hidden = true }, 260)
  }

  for (const sel of ['[data-full-seek]', '[data-mini-seek]']) {
    const input = $(sel)
    input.addEventListener('input', () => {
      seeking = true
      fillRange(input)
      const sec = (input.value / 1000) * player.duration
      $('[data-full-pos]').textContent = fmtTime(sec)
      $('[data-mini-pos]').textContent = fmtTime(sec)
    })
    input.addEventListener('change', () => {
      seeking = false
      player.seek((input.value / 1000) * player.duration)
    })
  }
  // Every volume control (bottom bar and full player) shares one level; mute
  // remembers the level to restore.
  const volumes = [...root.querySelectorAll('[data-volume]')]
  let unmuted = readJSON('jm-music-volume-restore', 1)
  function setVolume(v) {
    v = Math.min(1, Math.max(0, Math.round(v * 100) / 100))
    player.audio.volume = v
    if (v > 0) unmuted = v
    const name = v === 0 ? 'volumeMute' : v < 0.5 ? 'volumeLow' : 'volume'
    for (const input of volumes) { input.value = Math.round(v * 100); fillRange(input) }
    root.querySelectorAll('[data-vol-icon]').forEach(b => {
      if (b.dataset.volIcon !== name) { b.dataset.volIcon = name; b.innerHTML = icon(name) }
      b.title = t(v === 0 ? 'unmute' : 'mute')
    })
    try {
      localStorage.setItem('jm-music-volume', String(v))
      localStorage.setItem('jm-music-volume-restore', String(unmuted))
    } catch {}
  }
  for (const input of volumes) {
    input.addEventListener('input', () => setVolume(input.value / 100))
    input.closest('.mu-volume').addEventListener('wheel', e => {
      e.preventDefault()
      setVolume(player.audio.volume + (e.deltaY < 0 ? 0.05 : -0.05))
    }, { passive: false })
  }
  setVolume(readJSON('jm-music-volume', 1))
  const toggleMute = () => setVolume(player.audio.volume > 0 ? 0 : (unmuted || 1))

  // Swipe down closes the full player; sideways on the cover changes song.
  {
    let sx = 0, sy = 0, dy = 0, dx = 0, active = false, onArt = false
    els.full.addEventListener('touchstart', e => {
      if (e.target.closest('input')) return
      active = true
      onArt = !!e.target.closest('[data-full-art]')
      sx = e.touches[0].clientX
      sy = e.touches[0].clientY
      dx = dy = 0
    }, { passive: true })
    els.full.addEventListener('touchmove', e => {
      if (!active) return
      dx = e.touches[0].clientX - sx
      dy = e.touches[0].clientY - sy
      if (dy > 0 && Math.abs(dy) > Math.abs(dx)) els.full.style.transform = `translateY(${dy}px)`
    }, { passive: true })
    els.full.addEventListener('touchend', () => {
      if (!active) return
      active = false
      els.full.style.transform = ''
      if (dy > 110 && Math.abs(dy) > Math.abs(dx)) closeFull()
      else if (onArt && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) dx < 0 ? player.next() : player.prev()
    })
  }

  // ---------- menus ----------
  let menuItems = []
  function openMenu(anchor, items) {
    menuItems = items.filter(Boolean)
    els.menu.innerHTML = menuItems.map((it, i) => it === '-' ? '<hr>' : `
      <button role="menuitem" data-menu-i="${i}" class="${it.danger ? 'is-danger' : ''}${it.on ? ' is-on' : ''}">
        ${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span>${it.on ? icon('check', 'mu-menu__check') : ''}
      </button>`).join('')
    els.menu.hidden = false
    els.scrim.hidden = false
    const sheet = !wide.matches
    els.menu.classList.toggle('is-sheet', sheet)
    if (sheet) {
      els.menu.style.left = els.menu.style.top = ''
    } else {
      const r = anchor.getBoundingClientRect()
      const host = root.getBoundingClientRect()
      const mw = els.menu.offsetWidth
      const mh = els.menu.offsetHeight
      let left = r.right - host.left - mw
      let top = r.bottom - host.top + 4
      if (left < 8) left = 8
      if (top + mh > host.height - 8) top = Math.max(8, r.top - host.top - mh - 4)
      els.menu.style.left = `${left}px`
      els.menu.style.top = `${top}px`
    }
  }

  function closeMenu() {
    els.menu.hidden = true
    els.scrim.hidden = true
    menuItems = []
  }

  els.menu.addEventListener('click', e => {
    const b = e.target.closest('[data-menu-i]')
    if (!b) return
    const it = menuItems[+b.dataset.menuI]
    closeMenu()
    it?.run?.()
  })
  els.scrim.addEventListener('click', closeMenu)

  function sleepMenu(anchor) {
    const cur = player.sleepEndOfTrack ? 'track' : player.sleepAt ? 'on' : 'off'
    openMenu(anchor, [
      { label: t('sleepOff'), on: cur === 'off', run: () => player.setSleep(0) },
      ...[15, 30, 45, 60].map(n => ({ label: t('sleepMinutes', { n }), run: () => player.setSleep(n) })),
      { label: t('sleepTrack'), on: cur === 'track', run: () => player.setSleep('track') },
    ])
  }

  // ---------- reorder ----------
  function startDrag(e, handle) {
    const list = handle.closest('[data-reorder]')
    const rowEl = handle.closest('[data-row]')
    if (!list || !rowEl) return
    e.preventDefault()
    const rowsEls = [...list.querySelectorAll('[data-row]')]
    const from = rowsEls.indexOf(rowEl)
    const startY = e.clientY
    const h = rowEl.offsetHeight
    let to = from
    rowEl.classList.add('is-dragging')
    handle.setPointerCapture?.(e.pointerId)
    const move = ev => {
      const dy = ev.clientY - startY
      rowEl.style.transform = `translateY(${dy}px)`
      to = Math.max(0, Math.min(rowsEls.length - 1, from + Math.round(dy / h)))
      rowsEls.forEach((r, k) => {
        if (r === rowEl) return
        let shift = 0
        if (from < to && k > from && k <= to) shift = -h
        if (from > to && k < from && k >= to) shift = h
        r.style.transform = shift ? `translateY(${shift}px)` : ''
      })
    }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
      rowsEls.forEach(r => { r.style.transform = '' })
      rowEl.classList.remove('is-dragging')
      if (to === from) return
      const base = player.index + 1
      player.move(base + from, base + to)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }

  return {
    applyLabels, toast, cover, scoreTag, renderPlayer, renderTime, openFull, closeFull, openMenu, closeMenu, sleepMenu, setVolume, toggleMute, startDrag,
    fullOpen: () => fullOpen,
    menuOpen: () => !els.menu.hidden,
  }
}
