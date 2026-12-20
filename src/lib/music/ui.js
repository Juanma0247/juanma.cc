import { getAuth, onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth'
import { getDatabase, ref, onValue } from 'firebase/database'
import { getStorage } from 'firebase/storage'
import { FIREBASE_CONFIG, isAllowed, LIMITS, RATING, PLAYBACK, saveSettings, resetSettings } from './config.js'
import { t } from './i18n.js'
import { icon, GOOGLE } from './icons.js'
import { Library, collator, jpegCover } from './library.js'
import { parseMp3, buildMp3, keepRanges, isMp3 } from './mp3.js'
import { openTrimmer } from './trim.js'
import { Player } from './player.js'
import { buildIndex, search, searchArtists } from './search.js'
import { normalizeTitle, isValidTitle, splitArtists, splitTagArtists, artistKey } from './names.js'
import { readFileTags, audioDuration } from './id3.js'

const LS = { user: 'jm-notes-user', ui: 'jm-music-ui', keys: 'jm-music-keys' }
const SORTS = ['title', 'title-desc', 'artist', 'recent', 'plays', 'score']
const SORT_LABEL = { title: 'sortTitle', 'title-desc': 'sortTitleDesc', artist: 'sortArtist', recent: 'sortRecent', plays: 'sortPlays', score: 'sortScore' }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const fmtTime = sec => {
  sec = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
const fmtSize = b => b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`
const fmtLong = sec => {
  const m = Math.round((sec || 0) / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}
const count = (n, one, many) => n === 1 ? t(one) : t(many, { n })

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}

export function mountMusic(root, opts) {
  const {
    firebaseApp,
    signIn,
    signOut,
    onHome = null,
    notesHref = '',
    offline = null,
    mediaSession,
    hardKeys = null,
  } = opts

  const auth = getAuth(firebaseApp)
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  const storage = getStorage(firebaseApp)
  const wide = window.matchMedia('(min-width: 60rem)')

  let resolveAuth
  const newGate = () => new Promise(r => { resolveAuth = r })
  const saved = readJSON(LS.ui, {})
  const state = {
    gate: newGate(),
    authed: false,
    online: false,
    tab: ['songs', 'artists', 'queue'].includes(saved.tab) ? saved.tab : 'songs',
    sort: SORTS.includes(saved.sort) ? saved.sort : 'title',
    artist: saved.artist || null,
    query: '',
    selecting: false,
    selected: new Set(),
    index: null,
    indexVersion: -1,
    fullOpen: false,
  }

  const library = new Library(db, storage)
  const player = new Player({
    library,
    resolveSrc: track => offline ? offline.src(track) : track.url,
    ...(mediaSession !== undefined ? { mediaSession } : {}),
  })
  const coverSrc = track => (offline ? offline.coverSrc(track) : track.cover) || ''

  root.classList.add('mu', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="mu-gate" hidden>
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${icon('music')}</span>
        <h2 data-t="gateTitle"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate-error hidden data-t="unauthorized"></p>
        <p class="nt-gate__loading" data-gate-loading data-t="loading"></p>
        <button class="nt-btn nt-btn--light" data-act="signin" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        <button class="nt-btn" data-act="signout" data-gate-signout hidden><span data-t="signOut"></span></button>
      </div>
    </div>
    <div class="mu-shell" hidden>
      <header class="mu-head">
        <div class="mu-head__row">
          ${onHome ? `<button class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
          <h1 class="mu-title nt-status-text" data-t="title"></h1>
          <span class="mu-grow"></span>
          ${notesHref ? `<a class="nt-icon" href="${notesHref}" data-t-title="notes">${icon('note')}</a>` : ''}
          <button class="nt-icon" data-act="upload" data-t-title="upload">${icon('upload')}</button>
          <button class="nt-icon" data-act="menu-main" data-t-title="more">${icon('more')}</button>
        </div>
        <label class="mu-search">
          ${icon('search')}
          <input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" data-search data-t-placeholder="search" />
          <button class="nt-icon mu-search__clear" data-act="clear-search" data-t-title="clearSearch" hidden>${icon('x')}</button>
        </label>
        <nav class="mu-tabs" role="tablist">
          <button role="tab" data-tab="songs" data-t="songs"></button>
          <button role="tab" data-tab="artists" data-t="artists"></button>
          <button role="tab" data-tab="queue" data-t="queue"></button>
        </nav>
      </header>
      <main class="mu-main" data-scroll></main>
      <div class="mu-selbar" hidden>
        <button class="nt-icon" data-act="sel-cancel" data-t-title="cancel">${icon('x')}</button>
        <span class="mu-selbar__count" data-sel-count></span>
        <button class="nt-icon" data-act="sel-all" data-t-title="selectAll">${icon('checkCircle')}</button>
        <button class="nt-icon" data-act="sel-queue" data-t-title="addToQueue">${icon('queue')}</button>
        <button class="nt-icon" data-act="sel-delete" data-t-title="delete">${icon('trash')}</button>
        <button class="nt-btn nt-btn--primary mu-selbar__play" data-act="sel-play" data-t-title="playSelection">${icon('play')}<span data-t="playSelection"></span></button>
      </div>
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
    </div>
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
    <dialog class="mu-dialog" data-dialog></dialog>
    <div class="mu-toast" data-toast hidden></div>
    <input type="file" accept="audio/*,.mp3,.m4a,.flac,.ogg,.wav" multiple hidden data-file-audio />
    <input type="file" accept="image/*" hidden data-file-cover />
    <span class="nt-sr" aria-live="polite" data-live></span>
  `

  const $ = sel => root.querySelector(sel)
  const els = {
    gate: $('.mu-gate'),
    shell: $('.mu-shell'),
    main: $('.mu-main'),
    search: $('[data-search]'),
    clear: $('.mu-search__clear'),
    selbar: $('.mu-selbar'),
    mini: $('[data-mini]'),
    full: $('[data-full]'),
    menu: $('[data-menu]'),
    scrim: $('[data-scrim]'),
    dialog: $('[data-dialog]'),
    toast: $('[data-toast]'),
    fileAudio: $('[data-file-audio]'),
    fileCover: $('[data-file-cover]'),
  }

  function applyLabels(scope = root) {
    scope.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    scope.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
    scope.querySelectorAll('[data-t-placeholder]').forEach(el => { el.placeholder = t(el.dataset.tPlaceholder) })
    scope.querySelectorAll('[data-t-aria-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.tAriaLabel)) })
  }

  function saveUI() {
    try { localStorage.setItem(LS.ui, JSON.stringify({ tab: state.tab, sort: state.sort, artist: state.artist })) } catch {}
  }

  let toastTimer = 0
  function toast(msg) {
    els.toast.textContent = msg
    els.toast.hidden = false
    $('[data-live]').textContent = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { els.toast.hidden = true }, 2600)
  }

  // ---------- covers and rows ----------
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

  function row(track, i, { removable = false, grip = false, current = false } = {}) {
    const sel = state.selecting
    const on = state.selected.has(track.id)
    return `
      <div class="mu-row${current ? ' is-current' : ''}${on ? ' is-selected' : ''}" data-row data-id="${track.id}" data-i="${i}">
        ${grip ? `<span class="mu-grip" data-grip>${icon('grip')}</span>` : ''}
        ${sel ? `<span class="mu-check">${icon(on ? 'checkCircle' : 'circle')}</span>` : ''}
        ${cover(track)}
        <span class="mu-row__text">
          <b>${esc(track.title)}</b>
          <small>${esc(track.artist || '')}</small>
        </span>
        <span class="mu-time">${fmtTime(track.duration)}${scoreTag(track.id)}</span>
        ${removable ? `<button class="nt-icon" data-act="row-remove" data-t-title="remove">${icon('x')}</button>` : ''}
        ${sel ? '' : `<button class="nt-icon mu-row__more" data-act="row-menu" data-t-title="more">${icon('more')}</button>`}
      </div>`
  }

  function rows(list, opt = {}) {
    const cur = player.current?.id
    return list.map((tr, i) => row(tr, i, { ...opt, current: tr.id === cur })).join('')
  }

  // ---------- views ----------
  let visibleIds = []
  let visibleLabel = ''

  function headerActions(label, ids) {
    return `
      <div class="mu-actions">
        <button class="nt-btn nt-btn--primary" data-act="play-visible">${icon('play')}<span>${t('playAll')}</span></button>
        <button class="nt-btn" data-act="shuffle-visible">${icon('shuffle')}<span>${t('shuffleAll')}</span></button>
      </div>`
  }

  function renderSongs() {
    const list = library.sorted(state.sort)
    visibleIds = list.map(x => x.id)
    visibleLabel = t('allSongs')
    if (!list.length) return `<p class="mu-empty">${library.loaded ? t('empty') : t('loading')}</p>`
    let body
    if (state.sort === 'artist') {
      body = ''
      let last = null
      list.forEach((tr, i) => {
        const a = tr.artists[0] || ''
        if (a !== last) { body += `<h3 class="mu-group">${esc(a || '?')}</h3>`; last = a }
        body += row(tr, i, { current: tr.id === player.current?.id })
      })
    } else body = rows(list)
    return `
      <div class="mu-bar">
        ${headerActions()}
        <button class="nt-btn nt-btn--ghost mu-sort" data-act="menu-sort">${icon('sort')}<span>${t(SORT_LABEL[state.sort])}</span></button>
      </div>
      <div class="mu-list">${body}</div>`
  }

  function renderArtists() {
    if (state.artist) return renderArtist(state.artist)
    visibleIds = []
    const list = library.artists
    if (!list.length) return `<p class="mu-empty">${t('empty')}</p>`
    return `
      <p class="mu-sub">${count(list.length, 'artistCount', 'artistsCount')}</p>
      <div class="mu-list">${list.map(a => `
        <button class="mu-row mu-row--artist" data-artist="${esc(a.name)}">
          ${cover(a.tracks.find(x => coverSrc(x)) || a.tracks[0])}
          <span class="mu-row__text"><b>${esc(a.name)}</b><small>${count(a.tracks.length, 'songCount', 'songsCount')}</small></span>
          ${icon('chevronRight')}
        </button>`).join('')}
      </div>`
  }

  function renderArtist(name) {
    const a = library.artists.find(x => x.name === name)
    if (!a) { state.artist = null; return renderArtists() }
    visibleIds = a.tracks.map(x => x.id)
    visibleLabel = a.name
    const covers = [...new Set(a.tracks.map(coverSrc).filter(Boolean))].slice(0, 4)
    return `
      <div class="mu-hero">
        <button class="nt-icon" data-act="back" data-t-title="back">${icon('chevronLeft')}</button>
        <span class="mu-mosaic mu-mosaic--${Math.max(1, covers.length)}">${covers.length ? covers.map(c => `<img src="${esc(c)}" alt="" loading="lazy">`).join('') : cover(a.tracks[0], 'md')}</span>
        <div class="mu-hero__text"><h2>${esc(a.name)}</h2><p class="mu-sub">${count(a.tracks.length, 'songCount', 'songsCount')}</p></div>
      </div>
      ${headerActions()}
      <div class="mu-list">${rows(a.tracks)}</div>`
  }

  function renderQueue() {
    const cur = player.current
    visibleIds = []
    if (!cur) return `<p class="mu-empty">${t('emptyQueue')}</p>`
    const upcoming = player.queue.slice(player.index + 1).map(id => library.get(id)).filter(Boolean)
    const base = player.index + 1
    return `
      <h3 class="mu-group">${t('nowPlaying')}${player.label ? ` · <span class="mu-muted">${esc(t('playingFrom', { name: player.label }))}</span>` : ''}</h3>
      <div class="mu-list">${row(cur, player.index, { current: true })}</div>
      <div class="mu-bar mu-bar--queue">
        <h3 class="mu-group">${t('upNext')} <span class="mu-muted">${upcoming.length ? count(upcoming.length, 'songCount', 'songsCount') : ''}</span></h3>
        ${upcoming.length ? `<button class="nt-btn nt-btn--ghost" data-act="clear-queue">${icon('trash')}<span>${t('clearQueue')}</span></button>` : ''}
      </div>
      <div class="mu-list" data-reorder="queue">${upcoming.map((tr, k) => row(tr, base + k, { grip: true, removable: true })).join('')}</div>`
  }

  function renderSearch() {
    if (state.indexVersion !== library.version) {
      state.index = buildIndex(library.tracks)
      state.indexVersion = library.version
    }
    const results = search(state.index, state.query)
    const artists = searchArtists(library.artists, state.query)
    visibleIds = results.map(r => r.track.id)
    visibleLabel = t('searchResults')
    if (!results.length && !artists.length) return `<p class="mu-empty">${t('noResults')}</p>`
    return `
      ${artists.length ? `<h3 class="mu-group">${t('searchArtists')}</h3>
        <div class="mu-chips">${artists.map(({ artist: a }) => `<button class="mu-chip" data-artist="${esc(a.name)}">${cover(a.tracks.find(x => coverSrc(x)) || a.tracks[0], 'xs')}<span>${esc(a.name)}</span></button>`).join('')}</div>` : ''}
      ${results.length ? `<div class="mu-bar"><h3 class="mu-group">${t('searchSongs')} <span class="mu-muted">${results.length}</span></h3>${headerActions()}</div>
        <div class="mu-list">${rows(results.map(r => r.track))}</div>` : ''}`
  }

  function render() {
    root.querySelectorAll('[data-tab]').forEach(b => {
      const on = !state.query && b.dataset.tab === state.tab
      b.classList.toggle('is-active', on)
      b.setAttribute('aria-selected', on ? 'true' : 'false')
    })
    const keep = els.main.scrollTop
    let html
    if (state.query) html = renderSearch()
    else if (state.tab === 'artists') html = renderArtists()
    else if (state.tab === 'queue') html = renderQueue()
    else html = renderSongs()
    els.main.innerHTML = html
    applyLabels(els.main)
    els.main.scrollTop = keep
    renderSelbar()
  }

  let renderQueued = 0
  function scheduleRender() {
    if (renderQueued) return
    renderQueued = requestAnimationFrame(() => { renderQueued = 0; render() })
  }

  function navigate(changes) {
    Object.assign(state, changes)
    saveUI()
    render()
    els.main.scrollTop = 0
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
    renderUpNext()
    const sl = $('[data-full-sleep]')
    sl.textContent = player.sleepEndOfTrack ? t('sleepAtEnd') : player.sleepAt ? t('sleepIn', { n: Math.max(1, Math.round((player.sleepAt - Date.now()) / 60000)) }) : ''
    root.querySelector('[data-act="sleep"]').classList.toggle('is-on', !!(player.sleepAt || player.sleepEndOfTrack))
    renderTime()
    if (!autoOpened && !els.shell.hidden) { autoOpened = true; openFull(true) }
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
    state.fullOpen = true
    els.full.hidden = false
    if (instant) {
      els.full.classList.add('is-instant', 'is-open')
      requestAnimationFrame(() => requestAnimationFrame(() => els.full.classList.remove('is-instant')))
      return
    }
    requestAnimationFrame(() => els.full.classList.add('is-open'))
  }

  function closeFull() {
    if (!state.fullOpen) return
    state.fullOpen = false
    els.full.classList.remove('is-open')
    els.full.style.transform = ''
    setTimeout(() => { if (!state.fullOpen) els.full.hidden = true }, 260)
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

  function trackMenu(anchor, track, { queueIndex = null } = {}) {
    openMenu(anchor, [
      { icon: 'playNext', label: t('playNext'), run: () => { player.playNext(track.id); toast(t('addedNext')) } },
      { icon: 'queue', label: t('addToQueue'), run: () => { player.addToQueue(track.id); toast(t('addedToQueue')) } },
      track.artists[0] && { icon: 'user', label: t('goToArtist'), run: () => { closeFull(); clearSearch(false); navigate({ tab: 'artists', artist: pickArtist(track) }) } },
      queueIndex != null && queueIndex !== player.index && { icon: 'x', label: t('remove'), run: () => player.removeAt(queueIndex) },
      { icon: 'checkCircle', label: t('select'), run: () => startSelect(track.id) },
      '-',
      { icon: 'edit', label: t('edit'), run: () => openEdit(track) },
      { icon: 'trash', label: t('delete'), danger: true, run: () => moveToTrash([track.id]) },
    ])
  }

  function trashedMenu(anchor, track) {
    const fail = err => toast(err?.message || String(err))
    openMenu(anchor, [
      { icon: 'restore', label: t('restore'), run: () => library.restoreTrack(track.id).then(() => toast(t('restored')), fail) },
      { icon: 'trash', label: t('purge'), danger: true, run: async () => {
        if (await confirmDialog(t('confirmPurge', { name: track.title }), t('purge'))) await library.purgeTrack(track.id).then(() => toast(t('purged')), fail)
      } },
    ])
  }

  function pickArtist(track) {
    return track.artists.find(a => library.artists.some(x => x.name === a)) || track.artists[0]
  }

  function sortMenu(anchor) {
    openMenu(anchor, SORTS.map(s => ({ label: t(SORT_LABEL[s]), on: s === state.sort, run: () => navigate({ sort: s }) })))
  }

  function mainMenu(anchor) {
    const user = auth.currentUser || readJSON(LS.user, null)
    openMenu(anchor, [
      { icon: 'upload', label: t('upload'), run: () => openUpload() },
      { icon: 'sliders', label: t('settings'), run: openSettings },
      { icon: 'trash', label: library.trash.length ? t('trashCount', { n: library.trash.length }) : t('trash'), run: openTrash },
      { icon: 'info', label: t('info'), run: openInfo },
      { icon: 'help', label: t('about'), run: openAbout },
      '-',
      { icon: 'logout', label: `${t('signOut')}${user?.email ? ` (${user.email})` : ''}`, run: doSignOut },
    ])
  }

  function sleepMenu(anchor) {
    const cur = player.sleepEndOfTrack ? 'track' : player.sleepAt ? 'on' : 'off'
    openMenu(anchor, [
      { label: t('sleepOff'), on: cur === 'off', run: () => player.setSleep(0) },
      ...[15, 30, 45, 60].map(n => ({ label: t('sleepMinutes', { n }), run: () => player.setSleep(n) })),
      { label: t('sleepTrack'), on: cur === 'track', run: () => player.setSleep('track') },
    ])
  }

  // ---------- dialogs ----------
  function showDialog(html, cls = '') {
    els.dialog.className = `mu-dialog ${cls}`
    delete els.dialog.dataset.view
    els.dialog.innerHTML = html
    applyLabels(els.dialog)
    if (!els.dialog.open) els.dialog.showModal()
  }

  function promptText(title, value = '') {
    return new Promise(resolve => {
      showDialog(`
        <form method="dialog" class="mu-form">
          <h3>${esc(title)}</h3>
          <input class="mu-input" name="v" value="${esc(value)}" required maxlength="120" autocomplete="off" />
          <div class="mu-form__actions">
            <button class="nt-btn" value="cancel" formnovalidate>${t('cancel')}</button>
            <button class="nt-btn nt-btn--primary" value="ok">${t('save')}</button>
          </div>
        </form>`)
      const input = els.dialog.querySelector('input')
      input.focus()
      input.select()
      els.dialog.addEventListener('close', () => {
        resolve(els.dialog.returnValue === 'ok' ? input.value.trim() : null)
      }, { once: true })
    })
  }

  function confirmDialog(text, okLabel = t('ok')) {
    return new Promise(resolve => {
      showDialog(`
        <form method="dialog" class="mu-form">
          <p>${esc(text)}</p>
          <div class="mu-form__actions">
            <button class="nt-btn" value="cancel">${t('cancel')}</button>
            <button class="nt-btn nt-btn--danger" value="ok">${esc(okLabel)}</button>
          </div>
        </form>`)
      els.dialog.addEventListener('close', () => resolve(els.dialog.returnValue === 'ok'), { once: true })
    })
  }

  function openAbout() {
    const sec = (title, body) => `<section class="mu-doc__sec"><h4>${esc(title)}</h4>${body}</section>`
    const paras = list => list.map(x => `<p class="mu-about__p">${esc(x)}</p>`).join('')
    const bullets = list => `<ul class="mu-help">${list.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul>`
    const guide = t('helpGuide').filter(([, , need]) => !need || (need === 'keys' ? hardKeys : offline))
    showDialog(`
      <form method="dialog" class="mu-form mu-doc">
        <h3>${t('about')}</h3>
        ${sec(t('aboutWhatTitle'), paras(t('aboutWhat')))}
        ${sec(t('aboutIdeasTitle'), bullets(t('aboutIdeas')))}
        <h3 class="mu-about__part">${t('aboutUseTitle')}</h3>
        ${guide.map(([title, items]) => sec(title, bullets(items))).join('')}
        ${sec(t('aboutBuiltTitle'), bullets(t('aboutBuilt')))}
        ${sec(t('aboutWhoTitle'), paras(t('aboutWho')))}
        ${sec(t('aboutHistoryTitle'), `<ol class="mu-history">${t('aboutHistory').map(([d, x]) => `<li><time>${esc(d)}</time><span>${esc(x)}</span></li>`).join('')}</ol>`)}
        <div class="mu-form__actions">
          <button type="button" class="nt-btn" data-open="info">${icon('info')}<span>${t('info')}</span></button>
          <span class="mu-grow"></span>
          <button class="nt-btn nt-btn--primary" value="ok">${t('ok')}</button>
        </div>
      </form>`, 'mu-dialog--doc')
  }

  const openDialog = () => els.dialog.open ? els.dialog.dataset.view || '' : ''
  function refreshDialog(view) {
    if (openDialog() !== view) return
    if (view === 'info') openInfo()
    else if (view === 'trash') openTrash()
  }
  els.dialog.addEventListener('close', () => { delete els.dialog.dataset.view })

  function listenStats() {
    const rows = library.tracks.map(tr => {
      const st = library.stats[tr.id] || {}
      return { tr, t: st.t || 0, s: st.s || 0, n: st.n || 0, last: st.last || 0, score: library.score(tr.id) }
    })
    const sum = k => rows.reduce((a, r) => a + r[k], 0)
    const heard = rows.reduce((a, r) => a + (r.tr.duration ? Math.min(r.t / r.tr.duration, r.s) : 0), 0)
    const byArtist = new Map()
    for (const r of rows) for (const name of r.tr.artists) byArtist.set(name, (byArtist.get(name) || 0) + r.t)
    const topArtist = [...byArtist].sort((x, y) => y[1] - x[1])[0]
    const judged = rows.filter(r => r.s > 0)
    return {
      rows, judged, listened: sum('t'), starts: sum('s'), plays: sum('n'),
      completion: sum('s') ? heard / sum('s') : 0,
      trial: rows.filter(r => library.onTrial(r.tr.id)).length,
      avgScore: rows.length ? rows.reduce((a, r) => a + r.score, 0) / rows.length : 0,
      last: rows.reduce((m, r) => (r.last > (m?.last || 0) ? r : m), null),
      topArtist: topArtist && topArtist[1] > 0 ? topArtist : null,
    }
  }

  function openInfo() {
    const total = library.tracks.reduce((s, x) => s + (x.duration || 0), 0)
    const bytes = library.tracks.reduce((s, x) => s + (x.size || 0), 0)
    const newest = library.tracks.reduce((m, x) => ((x.added || 0) > (m?.added || 0) ? x : m), null)
    const L = listenStats()
    const n = library.tracks.length
    const pct = v => `${Math.round(v * 100)} %`
    const items = [
      ['music', t('infoSongs'), `${count(n, 'songCount', 'songsCount')} · ${fmtTime(total)}`],
      ['clock', t('infoAvgLength'), n ? fmtTime(total / n) : '0:00'],
      ['cloud', t('infoCloud'), fmtSize(bytes)],
      ['user', t('infoArtists'), String(library.artists.length)],
    ]
    if (newest) items.push(['plus', t('infoNewest'), `${newest.title}${newest.added ? ` · ${new Date(newest.added).toLocaleDateString()}` : ''}`])
    if (offline) {
      const st = offline.status()
      const parts = [t('offlineCount', { n: st.local, total: n })]
      if (st.active) parts.push(t('downloading', { i: st.active.i, n: st.active.n }))
      else if (st.waiting) parts.push(t('downloadPaused'))
      items.push(['device', t('infoDevice'), parts.join(' · ')])
      if (offline.bytes) items.push(['download', t('infoStorage'), fmtSize(offline.bytes())])
    }
    items.push(['trash', t('infoTrash'), count(library.trash.length, 'songCount', 'songsCount')])
    const listening = [
      ['headphones', t('infoListened'), fmtLong(L.listened)],
      ['play', t('infoStarts'), t('infoStartsVal', { s: L.starts, n: L.plays })],
      ['check', t('infoCompletion'), pct(L.completion)],
      ['star', t('infoAvgScore'), L.avgScore.toFixed(2)],
      ['flask', t('infoTrial'), t('infoTrialVal', { n: L.trial, total: n, secs: RATING.trialSecs })],
    ]
    if (L.topArtist) listening.push(['user', t('infoTopArtist'), `${L.topArtist[0]} · ${fmtLong(L.topArtist[1])}`])
    if (L.last?.last) listening.push(['restore', t('infoLast'), `${L.last.tr.title} · ${new Date(L.last.last).toLocaleString()}`])
    const dl = list => `<dl class="mu-info">${list.map(([ic, k, v]) => `<div>${icon(ic)}<dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
    const top = (title, list, val) => list.length ? `<section class="mu-doc__sec"><h4>${esc(title)}</h4><ol class="mu-rank">${list.map(r => `<li><span>${esc(r.tr.title)}<small>${esc(r.tr.artist || '')}</small></span>${val(r)}</li>`).join('')}</ol></section>` : ''
    const sc = r => `<em class="mu-score" style="--s:${Math.round(r.score * 100)}%">${r.score.toFixed(2)}</em>`
    const best = [...L.judged].sort((a, b) => b.score - a.score || b.t - a.t).slice(0, 5)
    const most = [...L.rows].filter(r => r.t > 0).sort((a, b) => b.t - a.t).slice(0, 5)
    const worst = L.judged.filter(r => r.s >= 2).sort((a, b) => a.score - b.score).slice(0, 5)
    showDialog(`
      <form method="dialog" class="mu-form mu-doc">
        <h3>${t('info')}</h3>
        <section class="mu-doc__sec"><h4>${t('infoLibrary')}</h4>${dl(items)}</section>
        <section class="mu-doc__sec"><h4>${t('infoListening')}</h4>${dl(listening)}</section>
        ${top(t('infoBest'), best, sc)}
        ${top(t('infoMost'), most, r => `<em class="mu-rank__v">${fmtLong(r.t)}</em>`)}
        ${top(t('infoWorst'), worst, sc)}
        <div class="mu-form__actions">
          <button type="button" class="nt-btn" data-open="about">${icon('help')}<span>${t('about')}</span></button>
          <span class="mu-grow"></span>
          <button class="nt-btn nt-btn--primary" value="ok">${t('ok')}</button>
        </div>
      </form>`, 'mu-dialog--doc')
    els.dialog.dataset.view = 'info'
  }

  function openTrash() {
    const list = library.trash
    showDialog(`
      <form method="dialog" class="mu-form mu-trash">
        <h3>${t('trash')}</h3>
        <p class="mu-sub">${list.length ? t('trashDesc') : t('trashEmpty')}</p>
        ${list.length ? `<div class="mu-trash__list">${list.map(tr => `
          <div class="mu-row${player.current?.id === tr.id ? ' is-current' : ''}" data-trash-id="${tr.id}">
            ${cover(tr)}
            <span class="mu-row__text"><b>${esc(tr.title)}</b><small>${esc(tr.artist || '')}</small></span>
            <button type="button" class="nt-icon" data-trash-act="play" data-t-title="${player.current?.id === tr.id && player.playing ? 'pause' : 'play'}">${icon(player.current?.id === tr.id && player.playing ? 'pause' : 'play')}</button>
            <button type="button" class="nt-icon" data-trash-act="restore" data-t-title="restore">${icon('restore')}</button>
            <button type="button" class="nt-icon mu-danger" data-trash-act="purge" data-t-title="purge">${icon('trash')}</button>
          </div>`).join('')}</div>` : ''}
        <div class="mu-form__actions">
          ${list.length ? `<button type="button" class="nt-btn nt-btn--ghost mu-danger" data-trash-act="purge-all">${icon('trash')}<span>${t('purgeAll')}</span></button><span class="mu-grow"></span>` : ''}
          <button class="nt-btn nt-btn--primary" value="ok">${t('ok')}</button>
        </div>
      </form>`)
    els.dialog.dataset.view = 'trash'
  }

  els.dialog.addEventListener('click', e => {
    const b = e.target.closest('[data-open]')
    if (!b) return
    if (b.dataset.open === 'about') openAbout()
    else if (b.dataset.open === 'info') openInfo()
  })

  els.dialog.addEventListener('click', async e => {
    const b = e.target.closest('[data-trash-act]')
    if (!b) return
    const id = b.closest('[data-trash-id]')?.dataset.trashId
    const fail = err => toast(err?.message || String(err))
    if (b.dataset.trashAct === 'play') {
      if (player.current?.id === id) player.toggle()
      else player.playTrashed(id, t('trash'))
    } else if (b.dataset.trashAct === 'restore') {
      await library.restoreTrack(id).then(() => toast(t('restored')), fail)
    } else if (b.dataset.trashAct === 'purge') {
      const tr = library.trash.find(x => x.id === id)
      if (await confirmDialog(t('confirmPurge', { name: tr?.title || '' }), t('purge'))) {
        await library.purgeTrack(id).then(() => toast(t('purged')), fail)
      }
      openTrash()
    } else if (b.dataset.trashAct === 'purge-all') {
      const ids = library.trash.map(x => x.id)
      if (await confirmDialog(t('confirmPurgeAll', { n: ids.length }), t('purgeAll'))) {
        for (const x of ids) await library.purgeTrack(x).catch(fail)
        toast(t('purged'))
      }
      openTrash()
    }
  })

  // ---------- phone buttons (app only) ----------
  const keysOn = () => readJSON(LS.keys, true) !== false
  let keysActive = null
  function syncKeys() {
    if (!hardKeys) return
    const active = keysOn() && player.playing
    if (active === keysActive) return
    keysActive = active
    hardKeys.setActive(active)
  }
  hardKeys?.onAction(action => {
    if (action === 'next') player.next()
    else if (action === 'prev') player.prev()
    else if (action === 'trash') trashCurrent()
  })

  const SETTING_FIELDS = [
    ['rating', 'trialSecs', 0, 600, 5, 's'],
    ['rating', 'spread', 0, 6, 0.5, ''],
    ['rating', 'prior', 0, 1, 0.05, ''],
    ['rating', 'priorWeight', 0, 20, 1, ''],
    ['playback', 'countSecs', 5, 300, 5, 's'],
    ['playback', 'seekStep', 1, 60, 1, 's'],
  ]
  const settingObj = group => (group === 'rating' ? RATING : PLAYBACK)

  function openSettings() {
    const field = ([group, key, min, max, step, unit]) => `
      <label class="mu-set">
        <span class="mu-set__text"><b>${t('set_' + key)}</b><small>${t('set_' + key + 'Hint')}</small></span>
        <span class="mu-set__ctl"><input class="mu-input mu-input--num" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${settingObj(group)[key]}" data-set="${group}.${key}" />${unit ? `<i>${unit}</i>` : ''}</span>
      </label>`
    const check = (attr, on, label, hint = '') => `
      <label class="mu-set mu-set--check">
        <span class="mu-set__text"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span>
        <input type="checkbox" ${attr} ${on ? 'checked' : ''} />
      </label>`
    const quick = [
      offline?.setWifiOnly && check('data-set-wifi', offline.wifiOnly, t('wifiOnly'), t('wifiOnlyHint')),
      hardKeys && check('data-keys-toggle', keysOn(), t('keysOn'), `${t('keysNext')} ${t('keysPrev')} ${t('keysHold')} ${t('keysTrash')}`),
      hardKeys && `<button type="button" class="nt-btn mu-set__btn" data-keys-settings>${icon('buttons')}<span>${t('keysOpenSettings')}</span></button>`,
    ].filter(Boolean).join('')
    showDialog(`
      <form method="dialog" class="mu-form mu-doc">
        <h3>${t('settings')}</h3>
        ${quick ? `<section class="mu-doc__sec"><h4>${t('setQuick')}</h4>${quick}</section>` : ''}
        <section class="mu-doc__sec">
          <h4>${t('setShuffle')}</h4>
          <p class="mu-sub">${t('setShuffleDesc')}</p>
          ${check('data-set-trial-first', RATING.trialFirst, t('set_trialFirst'), t('set_trialFirstHint'))}
          ${SETTING_FIELDS.filter(f => f[0] === 'rating').map(field).join('')}
          <p class="mu-sub" data-set-ratio>${t('setRatio', { x: Math.round(Math.exp(RATING.spread)) })}</p>
        </section>
        <section class="mu-doc__sec">
          <h4>${t('setPlayback')}</h4>
          ${SETTING_FIELDS.filter(f => f[0] === 'playback').map(field).join('')}
        </section>
        <p class="mu-sub">${t('setLocal')}</p>
        <div class="mu-form__actions">
          <button type="button" class="nt-btn nt-btn--ghost" data-set-reset>${icon('restore')}<span>${t('setReset')}</span></button>
          <span class="mu-grow"></span>
          <button class="nt-btn nt-btn--primary" value="ok">${t('ok')}</button>
        </div>
      </form>`, 'mu-dialog--doc')
    els.dialog.dataset.view = 'settings'
    const d = els.dialog
    d.querySelectorAll('[data-set]').forEach(input => input.addEventListener('change', () => {
      const [group, key] = input.dataset.set.split('.')
      const f = SETTING_FIELDS.find(x => x[0] === group && x[1] === key)
      const v = Number(input.value)
      if (!Number.isFinite(v)) { input.value = settingObj(group)[key]; return }
      const clamped = Math.min(f[3], Math.max(f[2], v))
      settingObj(group)[key] = clamped
      input.value = clamped
      saveSettings()
      d.querySelector('[data-set-ratio]').textContent = t('setRatio', { x: Math.round(Math.exp(RATING.spread)) })
      scheduleRender()
    }))
    d.querySelector('[data-set-trial-first]').addEventListener('change', e => { RATING.trialFirst = e.target.checked; saveSettings() })
    d.querySelector('[data-set-wifi]')?.addEventListener('change', e => { offline.setWifiOnly(e.target.checked); scheduleRender() })
    d.querySelector('[data-keys-toggle]')?.addEventListener('change', e => {
      try { localStorage.setItem(LS.keys, JSON.stringify(e.target.checked)) } catch {}
      syncKeys()
    })
    d.querySelector('[data-keys-settings]')?.addEventListener('click', () => hardKeys.openSettings())
    d.querySelector('[data-set-reset]').addEventListener('click', () => { resetSettings(); scheduleRender(); openSettings() })
  }

  async function moveToTrash(ids, { skip = false } = {}) {
    if (skip && ids.includes(player.current?.id)) player.next()
    else if (ids.includes(player.current?.id)) player.pause()
    for (const id of ids) {
      await library.trashTrack(id).catch(err => toast(err?.message || String(err)))
    }
    stopSelect()
    toast(ids.length === 1 ? t('deleted') : t('deletedMany', { n: ids.length }))
  }

  function trashCurrent() {
    const cur = player.current
    if (cur && !player.isTrashed(cur.id)) moveToTrash([cur.id], { skip: true })
  }

  // ---------- upload ----------
  let upload = null

  // Splits the field and reuses the spelling the library already has for each artist.
  function artistList(v) {
    const known = new Map(library.artists.map(a => [artistKey(a.name), a.name]))
    const seen = new Set()
    return (Array.isArray(v) ? v : splitArtists(v)).map(a => known.get(artistKey(a)) || a).filter(a => {
      const k = artistKey(a)
      if (!k || seen.has(k)) return false
      seen.add(k)
      return true
    })
  }

  async function describeFile(file) {
    const item = { file, title: '', artist: '', year: '', duration: 0, cover: null, coverUrl: '', fromFile: {}, status: 'ready', progress: 0, error: '' }
    const audio = /^audio\//.test(file.type) || /\.(mp3|m4a|aac|ogg|flac|wav|webm|opus)$/i.test(file.name)
    if (!audio) { item.status = 'invalid'; item.error = t('notAudio'); return item }
    if (file.size > LIMITS.audioBytes) { item.status = 'invalid'; item.error = t('tooBig') }
    let tags = {}
    try { tags = await readFileTags(file) } catch {}
    item.fromFile = { artist: tags.artist || '', year: tags.year || '' }
    const base = file.name.replace(/\.[a-z0-9]+$/i, '')
    item.title = normalizeTitle(base)
    item.titleFixed = item.title !== base
    item.artist = artistList(splitTagArtists(tags.artists)).join('; ')
    item.year = tags.year || ''
    if (tags.picture) {
      item.cover = new Blob([tags.picture.data], { type: tags.picture.mime })
      item.coverUrl = URL.createObjectURL(item.cover)
    }
    item.duration = await audioDuration(file)
    item.mp3 = isMp3(file)
    return item
  }

  // Bytes of the song being edited: the app's local copy when there is one.
  async function itemBytes(it) {
    if (it.bytes) return it.bytes
    if (it.file) return (it.bytes = new Uint8Array(await it.file.arrayBuffer()))
    const track = library.get(it.editId)
    let res = null
    try { res = await fetch(await player.resolveSrc(track)) } catch {}
    if (!res?.ok) res = await fetch(track.url)
    if (!res.ok) throw new Error(t('trimDownloadFailed'))
    return (it.bytes = new Uint8Array(await res.arrayBuffer()))
  }

  async function itemCoverTag(it) {
    let blob = it.cover
    if (!blob && it.editId) {
      const track = library.get(it.editId)
      try { const r = await fetch(coverSrc(track) || track.cover); if (r.ok) blob = await r.blob() } catch {}
    }
    if (!blob) return null
    try { return await jpegCover(blob) } catch { return null }
  }

  // MP3s are rewritten without any tag but title, artists and cover (plus the
  // Xing frame that keeps the duration right), with the cuts applied.
  async function prepareAudio(it) {
    if (!it.mp3) return { file: it.file, duration: it.duration }
    const bytes = await itemBytes(it)
    const info = parseMp3(bytes)
    if (!info) return { file: it.file, duration: it.duration }
    const keep = keepRanges(it.cuts || [], info.duration).keep
    const out = buildMp3(info, { keep, tag: { title: it.title, artists: artistList(it.artist), cover: await itemCoverTag(it) } })
    const name = `${it.title || 'audio'}.mp3`
    return { file: new File([out.bytes], name, { type: 'audio/mpeg' }), duration: out.duration }
  }

  async function trimItem(i) {
    const it = upload?.items[i]
    if (!it) return
    try {
      upload.statusText = t('trimLoading')
      const bytes = await itemBytes(it)
      const cuts = await openTrimmer({ root, bytes, title: it.title, cuts: it.cuts || [], t, icon })
      if (cuts && upload?.items[i] === it) it.cuts = cuts
    } catch (err) {
      toast(err?.message || String(err))
    }
    if (upload) { upload.statusText = ''; renderUpload() }
  }

  function trimLabel(it) {
    if (!it.cuts?.length) return t('trimOpen')
    const removed = it.cuts.reduce((s, [a, b]) => s + b - a, 0)
    return t('trimDone', { n: it.cuts.length, s: Math.round(removed) })
  }

  function itemIssues(item, i) {
    const issues = []
    if (!isValidTitle(item.title)) issues.push({ kind: 'error', text: t('titleRule') })
    if (!artistList(item.artist).length) issues.push({ kind: 'error', text: t('artistMissing') })
    if (item.missing?.includes('cover') && !item.cover && !item.coverUrl) issues.push({ kind: 'warn', text: t('coverMissing') })
    const dupLib = library.titleTaken(item.title, item.editId || null)
    const dupBatch = upload?.items.some((x, k) => k !== i && x.status !== 'invalid' && x.title.toLowerCase() === item.title.toLowerCase())
    if (item.title && (dupLib || dupBatch)) issues.push({ kind: 'warn', text: t('duplicate', { name: item.title }) })
    return issues
  }

  function itemCard(item, i) {
    if (item.status === 'invalid') {
      return `<div class="mu-up is-invalid" data-up="${i}"><span class="mu-up__file">${esc(item.file.name)}</span><span class="mu-up__error">${esc(item.error)}</span><button type="button" class="nt-icon" data-up-act="remove" data-t-title="remove">${icon('x')}</button></div>`
    }
    const issues = itemIssues(item, i)
    const busy = item.status === 'uploading' || item.status === 'done'
    const ff = item.fromFile || {}
    const fromFile = [ff.artist && `${t('fieldArtist')}: ${ff.artist}`, ff.year && `${t('fieldYear')}: ${ff.year}`, item.duration && fmtTime(item.duration), item.file && fmtSize(item.file.size)].filter(Boolean)
    return `
      <div class="mu-up is-${item.status}" data-up="${i}">
        <button type="button" class="mu-up__cover" data-up-act="cover" ${busy ? 'disabled' : ''} title="${item.coverUrl ? t('coverChange') : t('coverAdd')}">
          ${item.coverUrl ? `<img src="${esc(item.coverUrl)}" alt="">` : `<span>${icon('image')}<small>${t('coverAdd')}</small></span>`}
        </button>
        <div class="mu-up__fields">
          <label><span>${t('fieldTitle')}</span><input class="mu-input" data-up-field="title" value="${esc(item.title)}" ${busy ? 'disabled' : ''} autocomplete="off" spellcheck="false" /></label>
          <label><span>${t('fieldArtist')}</span><input class="mu-input${artistList(item.artist).length ? '' : ' is-missing'}" data-up-field="artist" value="${esc(item.artist)}" placeholder="${t('fieldArtistHint')}" ${busy ? 'disabled' : ''} autocomplete="off" list="mu-artists" /></label>
          ${fromFile.length && item.file ? `<p class="mu-up__meta"><b>${t('fromFile')}:</b> ${fromFile.map(esc).join(' · ')}</p>` : ''}
          ${item.mp3 && !busy ? `<div class="mu-up__trim"><button type="button" class="nt-btn${item.cuts?.length ? ' nt-btn--primary' : ''}" data-up-act="trim">${icon('scissors')}<span>${trimLabel(item)}</span></button>${item.file ? `<small>${t('cleanNote')}</small>` : ''}</div>` : ''}
          ${item.titleFixed && !item.editId ? `<p class="mu-up__note">${icon('check')}${t('titleFixed')}</p>` : ''}
          ${item.missing?.length ? `<p class="mu-up__warn">${esc(t('completeNote', { list: item.missing.map(k => t('missing_' + k)).join(', ') }))}</p>` : ''}
          <div data-up-issues>${issues.map(x => `<p class="mu-up__${x.kind}">${esc(x.text)}</p>`).join('')}</div>
          ${item.status === 'uploading' || item.status === 'done' ? `<div class="mu-up__progress"><span style="width:${Math.round(item.progress * 100)}%"></span></div>` : ''}
          ${item.status === 'error' ? `<p class="mu-up__error">${esc(item.error)}</p>` : ''}
        </div>
        ${busy ? (item.status === 'done' ? `<span class="mu-up__done">${icon('checkCircle')}</span>` : '') : `<button type="button" class="nt-icon" data-up-act="remove" data-t-title="remove">${icon('x')}</button>`}
      </div>`
  }

  function uploadReady() {
    if (!upload) return []
    return upload.items.filter((x, i) => (x.status === 'ready' || x.status === 'error') && !itemIssues(x, i).some(k => k.kind === 'error'))
  }

  function renderUpload() {
    if (!upload) return
    const pending = upload.items.filter(x => x.status === 'ready' || x.status === 'error')
    const ready = uploadReady()
    const editing = upload.edit
    const list = els.dialog.querySelector('[data-up-list]')
    const keep = list?.scrollTop || 0
    showDialog(`
      <form method="dialog" class="mu-form mu-form--upload" data-up-form>
        <h3>${editing ? t(upload.items[0]?.missing ? 'completeTitle' : 'editTitle') : t('uploadTitle')}</h3>
        ${editing ? '' : `<div class="mu-drop" data-drop>
          <button type="button" class="nt-btn" data-up-act="pick">${icon('upload')}<span>${t('uploadPick')}</span></button>
          <small>${t('uploadDrop')}</small>
          <small class="mu-muted">${t('titleRule')}</small>
        </div>`}
        <div class="mu-up-list" data-up-list>${upload.items.map(itemCard).join('')}</div>
        <datalist id="mu-artists">${library.artists.map(a => `<option value="${esc(a.name)}">`).join('')}</datalist>
        <p class="mu-sub" data-up-status>${upload.running ? esc(upload.statusText || '') : ''}</p>
        <div class="mu-form__actions">
          ${editing ? `<button type="button" class="nt-btn nt-btn--ghost mu-danger" data-up-act="delete">${icon('trash')}<span>${t('delete')}</span></button><span class="mu-grow"></span>` : ''}
          <button class="nt-btn" value="cancel" formnovalidate>${t(upload.running ? 'close' : 'cancel')}</button>
          <button type="button" class="nt-btn nt-btn--primary" data-up-act="go" ${ready.length && !upload.running ? '' : 'disabled'}>${editing ? t('save') : t('uploadAll', { n: ready.length || pending.length || 0 })}</button>
        </div>
      </form>`, 'mu-dialog--wide')
    const nl = els.dialog.querySelector('[data-up-list]')
    if (nl) nl.scrollTop = keep
  }

  function refreshIssues(i) {
    const card = els.dialog.querySelector(`[data-up="${i}"]`)
    const item = upload.items[i]
    if (!card || !item) return
    card.querySelector('[data-up-issues]').innerHTML = itemIssues(item, i).map(x => `<p class="mu-up__${x.kind}">${esc(x.text)}</p>`).join('')
    card.querySelector('[data-up-field="artist"]')?.classList.toggle('is-missing', !artistList(item.artist).length)
    const go = els.dialog.querySelector('[data-up-act="go"]')
    const ready = uploadReady()
    if (go) {
      go.disabled = !ready.length || upload.running
      if (!upload.edit) go.textContent = t('uploadAll', { n: ready.length })
    }
  }

  async function addFiles(files) {
    if (!upload) openUpload()
    const list = [...files]
    const start = upload.items.length
    upload.items.push(...list.map(file => ({ file, title: file.name, artist: '', status: 'reading', fromFile: {} })))
    renderUpload()
    for (let k = 0; k < list.length; k++) {
      upload.items[start + k] = await describeFile(list[k])
      if (k % 8 === 7 || k === list.length - 1) renderUpload()
    }
  }

  function openUpload() {
    upload = { items: [], running: false, edit: false }
    renderUpload()
    els.dialog.addEventListener('close', () => {
      if (upload) upload.cancelled = true
      upload?.items.forEach(x => x.coverUrl && x.coverUrl.startsWith('blob:') && URL.revokeObjectURL(x.coverUrl))
      upload = null
    }, { once: true })
  }

  function openEdit(track) {
    upload = {
      edit: true,
      running: false,
      items: [{ editId: track.id, mp3: /\.mp3$/i.test(track.audioPath || '') || /mpeg|mp3/.test(track.mime || ''), file: null, title: track.title, artist: track.artists.join('; '), year: track.year || '', duration: track.duration, cover: null, coverUrl: coverSrc(track), fromFile: {}, status: 'ready', progress: 0, missing: track.missing?.length ? track.missing : null }],
    }
    renderUpload()
    els.dialog.addEventListener('close', () => { upload = null }, { once: true })
  }

  // The edit dialog is replaced by the confirmation, so the form state is restored afterwards.
  async function confirmTrim() {
    const saved = upload
    const ok = await confirmDialog(t('trimConfirm'), t('trimConfirmOk'))
    upload = saved
    renderUpload()
    els.dialog.addEventListener('close', () => { upload = null }, { once: true })
    return ok
  }

  async function runUpload() {
    const items = uploadReady()
    if (!items.length || upload.running) return
    upload.running = true
    if (upload.edit) {
      const it = items[0]
      try {
        if (it.cuts?.length && !(await confirmTrim())) { upload.running = false; return }
        await library.editTrack(it.editId, { title: it.title, artists: artistList(it.artist), cover: it.cover, complete: !!it.missing })
        if (it.cuts?.length) {
          upload.statusText = t('trimSaving')
          renderUpload()
          const out = await prepareAudio(it)
          await library.replaceAudio(it.editId, out.file, out.duration)
          toast(t('trimSaved'))
        }
        els.dialog.close()
      } catch (err) {
        upload.running = false
        it.status = 'error'
        it.error = err?.message || String(err)
        renderUpload()
      }
      return
    }
    let done = 0
    for (let k = 0; k < items.length; k++) {
      if (!upload || upload.cancelled) return
      const it = items[k]
      it.status = 'uploading'
      it.progress = 0
      upload.statusText = t('uploading', { i: k + 1, n: items.length })
      renderUpload()
      const idx = upload.items.indexOf(it)
      try {
        const out = await prepareAudio(it)
        it.bytes = null
        await library.addTrack({ file: out.file, title: it.title, artists: artistList(it.artist), year: it.year, duration: out.duration, cover: it.cover }, p => {
          it.progress = p
          const bar = els.dialog.querySelector(`[data-up="${idx}"] .mu-up__progress span`)
          if (bar) bar.style.width = `${Math.round(p * 100)}%`
        })
        it.status = 'done'
        it.progress = 1
        done++
      } catch (err) {
        it.status = 'error'
        it.error = err?.message === 'too-big' ? t('tooBig') : t('uploadFailed', { name: it.title })
        console.warn('[music] upload', err)
      }
    }
    if (!upload) return
    upload.running = false
    upload.statusText = ''
    renderUpload()
    toast(done === 1 ? t('uploadOneDone') : t('uploadDone', { n: done }))
    if (upload.items.every(x => x.status === 'done')) els.dialog.close()
  }

  els.dialog.addEventListener('input', e => {
    const f = e.target.closest('[data-up-field]')
    if (!f || !upload) return
    const i = +f.closest('[data-up]').dataset.up
    upload.items[i][f.dataset.upField] = f.value
    refreshIssues(i)
  })
  els.dialog.addEventListener('focusout', e => {
    const f = e.target.closest('[data-up-field="title"]')
    if (!f || !upload) return
    const i = +f.closest('[data-up]').dataset.up
    const fixed = normalizeTitle(f.value)
    if (fixed !== f.value) { f.value = fixed; upload.items[i].title = fixed; refreshIssues(i) }
  })
  let coverTarget = -1
  els.dialog.addEventListener('click', async e => {
    const b = e.target.closest('[data-up-act]')
    if (!b || !upload) return
    const card = b.closest('[data-up]')
    const i = card ? +card.dataset.up : -1
    switch (b.dataset.upAct) {
      case 'pick': els.fileAudio.click(); break
      case 'remove': upload.items.splice(i, 1); renderUpload(); break
      case 'cover': coverTarget = i; els.fileCover.click(); break
      case 'go': runUpload(); break
      case 'trim': trimItem(i); break
      case 'delete': {
        const id = upload.items[0].editId
        els.dialog.close()
        moveToTrash([id])
        break
      }
    }
  })
  els.dialog.addEventListener('dragover', e => { if (upload && !upload.edit) { e.preventDefault(); els.dialog.querySelector('[data-drop]')?.classList.add('is-over') } })
  els.dialog.addEventListener('dragleave', () => els.dialog.querySelector('[data-drop]')?.classList.remove('is-over'))
  els.dialog.addEventListener('drop', e => {
    if (!upload || upload.edit) return
    e.preventDefault()
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files)
  })
  els.fileAudio.addEventListener('change', () => {
    if (els.fileAudio.files.length) addFiles(els.fileAudio.files)
    els.fileAudio.value = ''
  })
  els.fileCover.addEventListener('change', () => {
    const file = els.fileCover.files[0]
    els.fileCover.value = ''
    if (!file || !upload || !upload.items[coverTarget]) return
    const it = upload.items[coverTarget]
    if (it.coverUrl?.startsWith('blob:')) URL.revokeObjectURL(it.coverUrl)
    it.cover = file
    it.coverUrl = URL.createObjectURL(file)
    renderUpload()
  })
  els.shell.addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault() })
  els.shell.addEventListener('drop', e => {
    if (!e.dataTransfer?.files?.length) return
    e.preventDefault()
    addFiles(e.dataTransfer.files)
  })

  // ---------- selection ----------
  function startSelect(id) {
    state.selecting = true
    state.selected = new Set(id ? [id] : [])
    render()
  }

  function stopSelect() {
    if (!state.selecting) return
    state.selecting = false
    state.selected.clear()
    render()
  }

  function renderSelbar() {
    els.selbar.hidden = !state.selecting
    root.classList.toggle('mu--selecting', state.selecting)
    if (state.selecting) $('[data-sel-count]').textContent = state.selected.size === 1 ? t('selectedOne') : t('selected', { n: state.selected.size })
  }

  function selectedIds() {
    const order = visibleIds.length ? visibleIds : [...state.selected]
    return order.filter(id => state.selected.has(id))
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

  els.main.addEventListener('pointerdown', e => {
    const handle = e.target.closest('[data-grip]')
    if (handle) startDrag(e, handle)
  })

  // Long press on a row starts the multi-selection.
  let pressTimer = 0
  let pressed = false
  els.main.addEventListener('pointerdown', e => {
    const r = e.target.closest('[data-row]')
    if (!r || e.target.closest('button, [data-grip]') || state.selecting) return
    pressed = false
    const x0 = e.clientX, y0 = e.clientY
    pressTimer = setTimeout(() => {
      pressed = true
      navigator.vibrate?.(12)
      startSelect(r.dataset.id)
      // The click that follows the release belongs to the long press.
      window.addEventListener('pointerup', () => setTimeout(() => { pressed = false }, 0), { once: true })
    }, 480)
    const cancel = ev => {
      if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return
      clearTimeout(pressTimer)
      els.main.removeEventListener('pointermove', cancel)
      els.main.removeEventListener('pointerup', cancel)
      els.main.removeEventListener('pointercancel', cancel)
    }
    els.main.addEventListener('pointermove', cancel)
    els.main.addEventListener('pointerup', cancel)
    els.main.addEventListener('pointercancel', cancel)
  })
  els.main.addEventListener('contextmenu', e => {
    const r = e.target.closest('[data-row]')
    if (!r) return
    e.preventDefault()
    if (!wide.matches) return
    const tr = library.get(r.dataset.id)
    if (tr) trackMenu(r, tr, menuContext(r))
  })

  function menuContext(r) {
    const list = r.closest('[data-reorder]')
    if (list?.dataset.reorder === 'queue' || (state.tab === 'queue' && !state.query)) return { queueIndex: +r.dataset.i }
    return {}
  }

  // ---------- events ----------
  function clearSearch(doRender = true) {
    els.search.value = ''
    state.query = ''
    els.clear.hidden = true
    if (doRender) render()
  }

  let searchTimer = 0
  els.search.addEventListener('input', () => {
    els.clear.hidden = !els.search.value
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      state.query = els.search.value.trim()
      render()
      els.main.scrollTop = 0
    }, 90)
  })
  els.search.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault()
      els.search.blur()
      if (visibleIds.length) player.playList(visibleIds, 0, { label: t('searchResults') })
    } else if (e.key === 'Escape') { clearSearch(); els.search.blur() }
  })

  root.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]')
    if (tab) {
      clearSearch(false)
      stopSelect()
      const same = tab.dataset.tab === state.tab
      navigate({ tab: tab.dataset.tab, ...(same ? { artist: null } : {}) })
      return
    }
    const artist = e.target.closest('[data-artist]')
    if (artist && els.main.contains(artist)) {
      clearSearch(false)
      navigate({ tab: 'artists', artist: artist.dataset.artist })
      return
    }

    const b = e.target.closest('[data-act]')
    const r = e.target.closest('[data-row]')
    if (!b && r && els.main.contains(r)) {
      if (pressed) { pressed = false; return }
      const id = r.dataset.id
      if (state.selecting) {
        state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id)
        r.classList.toggle('is-selected', state.selected.has(id))
        r.querySelector('.mu-check').innerHTML = icon(state.selected.has(id) ? 'checkCircle' : 'circle')
        renderSelbar()
        return
      }
      if (state.tab === 'queue' && !state.query) { player.jump(+r.dataset.i); return }
      player.playList(visibleIds, visibleIds.indexOf(id), { label: visibleLabel, shuffle: false })
      return
    }
    if (!b) return
    switch (b.dataset.act) {
      case 'signin':
        Promise.resolve(signIn()).catch(err => { console.warn(err); toast(err?.message || String(err)) })
        break
      case 'signout': doSignOut(); break
      case 'home': onHome?.(); break
      case 'upload': openUpload(); break
      case 'menu-main': mainMenu(b); break
      case 'menu-sort': sortMenu(b); break
      case 'clear-search': clearSearch(); els.search.focus(); break
      case 'back': navigate({ artist: null }); break
      case 'play-visible': player.playList(visibleIds, 0, { label: visibleLabel, shuffle: false }); break
      case 'shuffle-visible': player.playList(visibleIds, -1, { label: visibleLabel, shuffle: true }); break
      case 'row-menu': {
        const tr = library.get(r?.dataset.id)
        if (tr) trackMenu(b, tr, menuContext(r))
        break
      }
      case 'row-remove': {
        if (r.closest('[data-reorder]')) player.removeAt(+r.dataset.i)
        break
      }
      case 'clear-queue': player.clearUpcoming(); break
      case 'toggle': player.toggle(); break
      case 'next': player.next(); break
      case 'prev': player.prev(); break
      case 'shuffle': player.setShuffle(!player.shuffle); break
      case 'repeat': player.cycleRepeat(); break
      case 'open-full': openFull(); break
      case 'close-full': closeFull(); break
      case 'full-artist': {
        const tr = player.current
        if (!tr) break
        closeFull()
        clearSearch(false)
        navigate({ tab: 'artists', artist: pickArtist(tr) })
        break
      }
      case 'full-queue': closeFull(); clearSearch(false); navigate({ tab: 'queue' }); break
      case 'menu-current': if (player.current) (player.isTrashed(player.current.id) ? trashedMenu : trackMenu)(b, player.current, { queueIndex: player.index }); break
      case 'mute': toggleMute(); break
      case 'sleep': sleepMenu(b); break
      case 'sel-cancel': stopSelect(); break
      case 'sel-all': {
        const all = visibleIds.length && visibleIds.every(id => state.selected.has(id))
        state.selected = new Set(all ? [] : visibleIds)
        render()
        break
      }
      case 'sel-play': {
        const ids = selectedIds()
        if (ids.length) player.playList(ids, 0, { label: t('selected', { n: ids.length }), shuffle: false })
        stopSelect()
        break
      }
      case 'sel-queue': {
        const ids = selectedIds()
        if (ids.length) { player.addToQueue(ids); toast(t('addedToQueue')) }
        stopSelect()
        break
      }
      case 'sel-delete': {
        const ids = selectedIds()
        if (ids.length) moveToTrash(ids)
        break
      }
    }
  })

  function onKey(e) {
    if (els.shell.hidden || root.closest('[hidden]') || els.dialog.open) return
    const typing = e.target.closest?.('input, textarea, [contenteditable]')
    if (e.key === '/' && !typing) { e.preventDefault(); els.search.focus(); return }
    if (typing) return
    if (e.key === ' ') { e.preventDefault(); player.toggle() }
    else if (e.key === 'ArrowRight' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); player.next() }
    else if (e.key === 'ArrowLeft' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); player.prev() }
    else if (e.key === 'ArrowRight') player.seek(player.position + PLAYBACK.seekStep)
    else if (e.key === 'ArrowLeft') player.seek(player.position - PLAYBACK.seekStep)
    else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && state.fullOpen) { e.preventDefault(); setVolume(player.audio.volume + (e.key === 'ArrowUp' ? 0.05 : -0.05)) }
    else if (e.key === 'm' || e.key === 'M') toggleMute()
    else if (e.key === 'Escape') { if (!els.menu.hidden) closeMenu(); else if (state.fullOpen) closeFull(); else stopSelect() }
  }
  window.addEventListener('keydown', onKey)

  function onLang() { applyLabels(); render(); renderPlayer(); setVolume(player.audio.volume) }
  window.addEventListener('langchanged', onLang)

  // ---------- data wiring ----------
  library.subscribe(() => {
    player.prime()
    offline?.sync(library.tracks, { fresh: library.fresh, trash: library.trash })
    setTimeout(askMissing, 400)
    scheduleRender()
    renderPlayer()
    refreshDialog('info')
    refreshDialog('trash')
  })
  player.subscribe(kind => {
    if (kind === 'time') { renderTime(); return }
    syncKeys()
    if (kind === 'error') toast(t('error'))
    renderPlayer()
    refreshDialog('trash')
    if (kind === 'track' || state.tab === 'queue') scheduleRender()
  })
  offline?.subscribe(() => refreshDialog('info'))

  // ---------- folder sync (desktop) and songs to complete ----------
  const dialogFree = () => els.dialog.open
    ? new Promise(r => els.dialog.addEventListener('close', () => setTimeout(r, 50), { once: true })).then(dialogFree)
    : Promise.resolve()

  // A song dropped in the synced folder is uploaded like the upload dialog
  // would (title from the file name, artists and cover from its tags); what
  // is missing is saved in `missing` and asked for on every device.
  async function importLocal(file) {
    const item = await describeFile(file)
    if (item.status === 'invalid') throw new Error(item.error)
    const base = file.name.replace(/\.[a-z0-9]+$/i, '')
    const title = item.title || base
    const artists = artistList(item.artist)
    const missing = []
    if (item.titleFixed || !isValidTitle(title) || library.titleTaken(title)) missing.push('title')
    if (!artists.length) missing.push('artists')
    if (!item.cover) missing.push('cover')
    const out = await prepareAudio({ ...item, title })
    const res = await library.addTrack({ file: out.file, title, artists, year: item.year, duration: out.duration, cover: item.cover, missing })
    if (item.coverUrl) URL.revokeObjectURL(item.coverUrl)
    toast(t('folderAdded', { name: title }))
    return res
  }

  offline?.attach?.({
    upload: importLocal,
    async trash(ids) {
      if (ids.includes(player.current?.id)) player.pause()
      for (const id of ids) await library.trashTrack(id).catch(err => console.warn('[music] trash', err))
      toast(t('folderTrashed', { n: ids.length }))
    },
    async confirm(kind, names) {
      await dialogFree()
      const list = names.slice(0, 8).join(', ') + (names.length > 8 ? '…' : '')
      return confirmDialog(t(kind === 'add' ? 'folderConfirmAdd' : 'folderConfirmDelete', { n: names.length, list }), t(kind === 'add' ? 'folderUpload' : 'folderTrash'))
    },
  })

  const asked = new Set()
  function askMissing() {
    if (!state.authed || !library.fresh || els.dialog.open || upload || els.shell.hidden || root.closest('[hidden]')) return
    const track = library.tracks.find(x => x.missing?.length && !asked.has(x.id))
    if (!track) return
    asked.add(track.id)
    openEdit(track)
    els.dialog.addEventListener('close', () => setTimeout(askMissing, 300), { once: true })
  }
  // The apps keep Music mounted while hidden: ask when it becomes visible.
  new ResizeObserver(() => askMissing()).observe(root)

  function renderStatus() {
    root.dataset.status = state.online ? 'synced' : state.authed ? 'offline' : 'loading'
    root.querySelector('.mu-title').title = t(state.online ? 'statusSynced' : state.authed ? 'statusOffline' : 'statusLoading')
  }

  // ---------- auth ----------
  function showGate(kind) {
    els.gate.hidden = false
    els.shell.hidden = true
    root.querySelector('[data-gate-loading]').hidden = kind !== 'loading'
    root.querySelector('[data-act="signin"]').hidden = kind !== 'signedout'
    root.querySelector('[data-gate-error]').hidden = kind !== 'unauthorized'
    root.querySelector('[data-gate-signout]').hidden = kind !== 'unauthorized'
  }

  let unsubConn = null
  let started = false
  function startSession() {
    els.gate.hidden = true
    els.shell.hidden = false
    if (started) return
    started = true
    library.start(state.gate)
    unsubConn = onValue(ref(db, '.info/connected'), snap => { state.online = snap.val() === true; renderStatus() })
    if (library.loaded) { player.prime(); offline?.sync(library.tracks, { fresh: library.fresh, trash: library.trash }) }
    render()
    renderPlayer()
    renderStatus()
  }

  async function doSignOut() {
    player.pause()
    if (signOut) await signOut()
    else await fbSignOut(auth)
  }

  applyLabels()
  const cached = readJSON(LS.user, null)
  if (cached && isAllowed(cached)) startSession()
  else showGate('loading')

  const unsubAuth = onAuthStateChanged(auth, user => {
    if (!user || !isAllowed(user)) {
      state.authed = false
      if (started) { library.stop(); unsubConn?.(); started = false; state.gate = newGate() }
      showGate(user ? 'unauthorized' : 'signedout')
      renderStatus()
      return
    }
    try { localStorage.setItem(LS.user, JSON.stringify({ uid: user.uid, email: user.email, displayName: user.displayName, photoURL: user.photoURL })) } catch {}
    state.authed = true
    resolveAuth()
    startSession()
    renderStatus()
  })

  return {
    player,
    library,
    // Returns true when it consumed a "back" gesture (Android back button).
    back() {
      if (els.dialog.open) { els.dialog.close(); return true }
      if (!els.menu.hidden) { closeMenu(); return true }
      if (state.fullOpen) { closeFull(); return true }
      if (state.selecting) { stopSelect(); return true }
      if (state.query) { clearSearch(); return true }
      if (state.artist) { navigate({ artist: null }); return true }
      if (state.tab !== 'songs') { navigate({ tab: 'songs' }); return true }
      return false
    },
    flush() { player.save() },
    destroy() {
      unsubAuth()
      library.stop()
      unsubConn?.()
      player.pause()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('langchanged', onLang)
    },
  }
}
