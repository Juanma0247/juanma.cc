import { icon } from './icons.js'
import { creditLabel } from './credits.js'
import { PLAYBACK } from './config.js'
import { Player } from './player.js'
import { buildIndex, search, searchArtists } from './search.js'
import { createView, esc, FULL, fmtTime, MINI, readJSON } from './view.js'

// The player for visitors: same view and same behaviour as the Space tool,
// without Firebase, sign-in or anything that writes. It reads music/public
// (see publish.js) and plays the official previews.
const LIST_URL = 'https://juamdg-default-rtdb.firebaseio.com/music/public.json'
const LS_UI = 'jm-music-public-ui'
const SORT_LABEL = { score: 'sortScore', title: 'sortTitle', 'title-desc': 'sortTitleDesc', artist: 'sortArtist', recent: 'sortRecent', plays: 'sortPlays' }
const TABS = ['songs', 'top', 'artists', 'queue']
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function t(key, vars) {
  let val = window.i18nGet('pd.music.' + key, key)
  if (vars) for (const [k, v] of Object.entries(vars)) val = val.replaceAll(`{${k}}`, String(v))
  return val
}
const count = (n, one, many) => (n === 1 ? t(one) : t(many, { n }))

// Same contract the player expects from the Space library, read only.
class PublicLibrary {
  constructor() {
    this.tracks = []
    this.artists = []
    this.trash = []
    this.byId = new Map()
    this.topIds = []
    this.loaded = false
  }

  set(data) {
    this.tracks = Object.entries(data?.tracks ?? {}).map(([id, v]) => ({
      id, title: v.t, artists: v.a, artist: v.a.join(', '), duration: v.d, added: v.m, plays: v.n ?? 0, rating: v.r ?? null,
      color: v.co, cover: v.c, url: v.x || v.p || '', full: !!v.x, credit: v.u ? { url: v.u, holder: v.h } : null,
    }))
    this.byId = new Map(this.tracks.map(x => [x.id, x]))
    this.topIds = (data?.top ?? []).filter(id => this.byId.has(id))
    const byName = new Map()
    for (const x of this.tracks) for (const name of x.artists) {
      const key = name.toLowerCase()
      if (!byName.has(key)) byName.set(key, { name, tracks: [] })
      byName.get(key).tracks.push(x)
    }
    this.artists = [...byName.values()].sort((a, b) => collator.compare(a.name, b.name))
    for (const a of this.artists) a.tracks.sort((x, y) => collator.compare(x.title, y.title))
    this.loaded = true
  }

  get(id) { return this.byId.get(id) }
  score(id) { return this.get(id)?.rating ?? 0.5 }
  onTrial() { return false }
  countStart() {}
  countPlay() {}
  addListened() {}

  sorted(mode) {
    const byTitle = (a, b) => collator.compare(a.title, b.title)
    const list = [...this.tracks]
    switch (mode) {
      case 'title-desc': return list.sort((a, b) => byTitle(b, a))
      case 'artist': return list.sort((a, b) => collator.compare(a.artists[0] || '', b.artists[0] || '') || byTitle(a, b))
      case 'recent': return list.sort((a, b) => b.added - a.added || byTitle(a, b))
      case 'plays': return list.sort((a, b) => b.plays - a.plays || byTitle(a, b))
      case 'score': return list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byTitle(a, b))
      default: return list.sort(byTitle)
    }
  }
}

// The covers of both catalogues are resized by their address.
const coverAt = (url, px) => (url || '').replace(/\/\d+x\d+bb\.(\w+)$/, `/${px}x${px}bb.$1`).replace(/\/\d+x\d+-/, `/${px}x${px}-`)

export function mountPublicMusic(root) {
  const library = new PublicLibrary()
  const player = new Player({ library, storageKey: 'jm-music-public' })
  const saved = readJSON(LS_UI, {})
  const state = {
    tab: TABS.includes(saved.tab) ? saved.tab : 'songs',
    sort: SORT_LABEL[saved.sort] ? saved.sort : 'score',
    artist: null, query: '', index: null, failed: false,
  }

  root.innerHTML = `
    <div class="mu-shell">
      <header class="mu-head">
        <div class="mu-head__row"><h1 class="mu-title" data-t="title"></h1></div>
        <label class="mu-search">
          ${icon('search')}
          <input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" data-search data-t-placeholder="search" data-t-aria-label="search" />
          <button class="nt-icon mu-search__clear" data-act="clear-search" data-t-title="clearSearch" hidden>${icon('x')}</button>
        </label>
        <nav class="mu-tabs" role="tablist">${TABS.map(x => `<button role="tab" data-tab="${x}" data-t="${x}"></button>`).join('')}</nav>
      </header>
      <div class="mu-main" data-scroll></div>
      ${MINI}
    </div>
    ${FULL}`

  const $ = sel => root.querySelector(sel)
  const els = { main: $('.mu-main'), search: $('[data-search]'), clear: $('.mu-search__clear') }
  const view = createView({ root, player, library, t, coverSrc: x => coverAt(x.cover, 120) })
  const { applyLabels, toast, cover, openMenu, closeMenu, closeFull, openFull, renderPlayer, renderTime } = view

  let visibleIds = []
  let visibleLabel = ''
  const playable = list => list.filter(x => x.url).map(x => x.id)

  // ---------- views ----------
  function row(x, i, { rank = 0, grip = false, removable = false } = {}) {
    return `
      <div class="mu-row${x.id === player.current?.id ? ' is-current' : ''}" data-row data-id="${x.id}" data-i="${i}">
        ${grip ? `<span class="mu-grip" data-grip>${icon('grip')}</span>` : ''}
        ${rank ? `<b class="mu-rankno">${rank}</b>` : ''}
        ${cover(x)}
        <button class="mu-row__text" data-act="play-row"><b>${esc(x.title)}</b><small>${esc(x.artist)}</small></button>
        <span class="mu-time">${fmtTime(x.duration)}${x.rating == null ? '' : view.scoreTag(x.id)}</span>
        ${x.credit ? `<a class="nt-icon" href="${esc(x.credit.url)}" target="_blank" rel="noopener" title="${esc(`${t(creditLabel(x.credit))} · ${x.credit.holder ?? ''}`)}" aria-label="${esc(`${t(creditLabel(x.credit))}: ${x.title}`)}">${icon('external')}</a>` : ''}
        ${removable ? `<button class="nt-icon" data-act="row-remove" data-t-title="remove">${icon('x')}</button>` : ''}
        <button class="nt-icon mu-row__more" data-act="row-menu" data-t-title="more">${icon('more')}</button>
      </div>`
  }
  const rows = (list, opt) => list.map((x, i) => row(x, i, opt)).join('')
  const actions = () => `
    <div class="mu-actions">
      <button class="nt-btn nt-btn--primary" data-act="play-visible">${icon('play')}<span>${t('playAll')}</span></button>
      <button class="nt-btn" data-act="shuffle-visible">${icon('shuffle')}<span>${t('shuffleAll')}</span></button>
    </div>`
  const show = (list, label) => { visibleIds = playable(list); visibleLabel = label }

  function renderSongs() {
    const list = library.sorted(state.sort)
    show(list, t('allSongs'))
    let last = null
    const body = state.sort !== 'artist' ? rows(list) : list.map((x, i) => {
      const name = x.artists[0] || ''
      const head = name === last ? '' : `<h3 class="mu-group">${esc(name)}</h3>`
      last = name
      return head + row(x, i)
    }).join('')
    return `
      <div class="mu-intro"><p>${t('lead')}</p><p>${t('about')}</p><p>${t('rating')}</p></div>
      <div class="mu-bar">${actions()}<button class="nt-btn nt-btn--ghost mu-sort" data-act="menu-sort">${icon('sort')}<span>${t(SORT_LABEL[state.sort])}</span></button></div>
      <div class="mu-list">${body}</div>`
  }

  function renderTop() {
    const list = library.topIds.map(id => library.get(id))
    show(list, t('top'))
    return `<div class="mu-bar">${actions()}</div><p class="mu-sub">${t('topDesc')}</p>
      <div class="mu-list">${list.map((x, i) => row(x, i, { rank: i + 1 })).join('')}</div>`
  }

  function renderArtists() {
    const a = state.artist && library.artists.find(x => x.name === state.artist)
    if (!a) {
      show([], '')
      return `<p class="mu-sub">${count(library.artists.length, 'artistCount', 'artistsCount')}</p>
        <div class="mu-list">${library.artists.map(x => `
          <button class="mu-row mu-row--artist" data-artist="${esc(x.name)}">
            ${cover(x.tracks.find(y => y.cover) || x.tracks[0])}
            <span class="mu-row__text"><b>${esc(x.name)}</b><small>${count(x.tracks.length, 'songCount', 'songsCount')}</small></span>
            ${icon('chevronRight')}
          </button>`).join('')}</div>`
    }
    show(a.tracks, a.name)
    const covers = [...new Set(a.tracks.map(x => coverAt(x.cover, 240)).filter(Boolean))].slice(0, 4)
    return `
      <div class="mu-hero">
        <button class="nt-icon" data-act="back" data-t-title="back">${icon('chevronLeft')}</button>
        <span class="mu-mosaic mu-mosaic--${Math.max(1, covers.length)}">${covers.length ? covers.map(c => `<img src="${esc(c)}" alt="" loading="lazy">`).join('') : cover(a.tracks[0], 'md')}</span>
        <div class="mu-hero__text"><h2>${esc(a.name)}</h2><p class="mu-sub">${count(a.tracks.length, 'songCount', 'songsCount')}</p></div>
      </div>
      ${actions()}
      <div class="mu-list">${rows(a.tracks)}</div>`
  }

  function renderQueue() {
    const cur = player.current
    show([], '')
    if (!cur) return `<p class="mu-empty">${t('emptyQueue')}</p>`
    const base = player.index + 1
    const next = player.queue.slice(base).map(id => library.get(id)).filter(Boolean)
    return `
      <h3 class="mu-group">${t('nowPlaying')}${player.label ? ` · <span class="mu-muted">${esc(t('playingFrom', { name: player.label }))}</span>` : ''}</h3>
      <div class="mu-list">${row(cur, player.index)}</div>
      <div class="mu-bar mu-bar--queue">
        <h3 class="mu-group">${t('upNext')} <span class="mu-muted">${next.length ? count(next.length, 'songCount', 'songsCount') : ''}</span></h3>
        ${next.length ? `<button class="nt-btn nt-btn--ghost" data-act="clear-queue">${icon('trash')}<span>${t('clearQueue')}</span></button>` : ''}
      </div>
      <div class="mu-list" data-reorder="queue">${next.map((x, k) => row(x, base + k, { grip: true, removable: true })).join('')}</div>`
  }

  function renderSearch() {
    state.index ??= buildIndex(library.tracks)
    const found = search(state.index, state.query).map(r => r.track)
    const artists = searchArtists(library.artists, state.query)
    show(found, t('searchResults'))
    if (!found.length && !artists.length) return `<p class="mu-empty">${t('noResults')}</p>`
    return `
      ${artists.length ? `<h3 class="mu-group">${t('searchArtists')}</h3>
        <div class="mu-chips">${artists.map(({ artist: a }) => `<button class="mu-chip" data-artist="${esc(a.name)}">${cover(a.tracks.find(x => x.cover) || a.tracks[0], 'xs')}<span>${esc(a.name)}</span></button>`).join('')}</div>` : ''}
      ${found.length ? `<div class="mu-bar"><h3 class="mu-group">${t('searchSongs')} <span class="mu-muted">${found.length}</span></h3>${actions()}</div>
        <div class="mu-list">${rows(found)}</div>` : ''}`
  }

  function render() {
    root.querySelectorAll('[data-tab]').forEach(b => {
      const on = !state.query && b.dataset.tab === state.tab
      b.classList.toggle('is-active', on)
      b.setAttribute('aria-selected', String(on))
    })
    const keep = els.main.scrollTop
    els.main.innerHTML = state.failed ? `<div class="mu-empty"><p>${t('loadError')}</p><button class="nt-btn" data-act="retry">${t('retry')}</button></div>`
      : !library.loaded ? `<div class="mu-list" aria-label="${esc(t('loading'))}">${'<div class="mu-row skel mu-skel"></div>'.repeat(12)}</div>`
      : state.query ? renderSearch()
      : state.tab === 'top' ? renderTop()
      : state.tab === 'artists' ? renderArtists()
      : state.tab === 'queue' ? renderQueue()
      : renderSongs()
    applyLabels(els.main)
    els.main.scrollTop = keep
  }

  let frame = 0
  const scheduleRender = () => { frame ||= requestAnimationFrame(() => { frame = 0; render() }) }

  function navigate(changes) {
    Object.assign(state, changes)
    try { localStorage.setItem(LS_UI, JSON.stringify({ tab: state.tab, sort: state.sort })) } catch {}
    render()
    els.main.scrollTop = 0
  }

  function clearSearch(paint = true) {
    els.search.value = ''
    state.query = ''
    els.clear.hidden = true
    if (paint) render()
  }

  // ---------- events ----------
  function trackMenu(anchor, x, queueIndex = null) {
    openMenu(anchor, [
      x.url && { icon: 'playNext', label: t('playNext'), run: () => { player.playNext(x.id); toast(t('addedNext')) } },
      x.url && { icon: 'queue', label: t('addToQueue'), run: () => { player.addToQueue(x.id); toast(t('addedToQueue')) } },
      { icon: 'user', label: t('goToArtist'), run: () => goToArtist(x) },
      queueIndex != null && queueIndex !== player.index && { icon: 'x', label: t('remove'), run: () => player.removeAt(queueIndex) },
      x.credit && { icon: 'external', label: t(creditLabel(x.credit)), run: () => window.open(x.credit.url, '_blank', 'noopener') },
    ])
  }

  function goToArtist(x) {
    closeFull()
    clearSearch(false)
    navigate({ tab: 'artists', artist: x.artists[0] })
  }

  let searchTimer = 0
  els.search.addEventListener('input', () => {
    els.clear.hidden = !els.search.value
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      state.query = els.search.value.trim()
      if (!library.loaded) return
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

  const inQueue = () => state.tab === 'queue' && !state.query

  root.addEventListener('click', e => {
    if (e.target.closest('a')) return
    const tab = e.target.closest('[data-tab]')
    if (tab) { clearSearch(false); navigate({ tab: tab.dataset.tab, artist: null }); return }
    const artist = e.target.closest('[data-artist]')
    if (artist) { clearSearch(false); navigate({ tab: 'artists', artist: artist.dataset.artist }); return }
    const b = e.target.closest('[data-act]')
    const r = e.target.closest('[data-row]')
    const act = b?.dataset.act ?? (r ? 'play-row' : '')
    switch (act) {
      case 'play-row': {
        const x = library.get(r.dataset.id)
        if (inQueue()) player.jump(+r.dataset.i)
        else if (!x.url) toast(t('noPreview'))
        else player.playList(visibleIds, visibleIds.indexOf(x.id), { label: visibleLabel, shuffle: false })
        break
      }
      case 'retry': load(); break
      case 'menu-sort': openMenu(b, Object.entries(SORT_LABEL).map(([k, label]) => ({ label: t(label), on: k === state.sort, run: () => navigate({ sort: k }) }))); break
      case 'clear-search': clearSearch(); els.search.focus(); break
      case 'back': navigate({ artist: null }); break
      case 'play-visible': player.playList(visibleIds, 0, { label: visibleLabel, shuffle: false }); break
      case 'shuffle-visible': player.playList(visibleIds, -1, { label: visibleLabel, shuffle: true }); break
      case 'row-menu': trackMenu(b, library.get(r.dataset.id), inQueue() ? +r.dataset.i : null); break
      case 'row-remove': player.removeAt(+r.dataset.i); break
      case 'clear-queue': player.clearUpcoming(); break
      case 'toggle': player.toggle(); break
      case 'next': player.next(); break
      case 'prev': player.prev(); break
      case 'shuffle': player.setShuffle(!player.shuffle); break
      case 'repeat': player.cycleRepeat(); break
      case 'open-full': openFull(); break
      case 'close-full': closeFull(); break
      case 'full-artist': if (player.current) goToArtist(player.current); break
      case 'full-queue': closeFull(); clearSearch(false); navigate({ tab: 'queue' }); break
      case 'menu-current': if (player.current) trackMenu(b, player.current, player.index); break
      case 'mute': view.toggleMute(); break
      case 'sleep': view.sleepMenu(b); break
    }
  })
  els.main.addEventListener('pointerdown', e => {
    const grip = e.target.closest('[data-grip]')
    if (grip) view.startDrag(e, grip)
  })

  window.addEventListener('keydown', e => {
    const typing = e.target.closest?.('input, textarea, [contenteditable]')
    if (e.key === '/' && !typing) { e.preventDefault(); els.search.focus(); return }
    if (e.key === 'Escape') { if (view.menuOpen()) closeMenu(); else closeFull(); return }
    if (typing || e.altKey || !player.current) return
    const mod = e.ctrlKey || e.metaKey
    if (e.key === ' ' && !e.target.closest?.('button, a')) { e.preventDefault(); player.toggle() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); mod ? player.next() : player.seek(player.position + PLAYBACK.seekStep) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); mod ? player.prev() : player.seek(player.position - PLAYBACK.seekStep) }
    else if (!mod && e.key.toLowerCase() === 'm') view.toggleMute()
  })
  window.addEventListener('langchanged', () => { applyLabels(); render(); renderPlayer() })

  player.subscribe(kind => {
    if (kind === 'time') { renderTime(); return }
    if (kind === 'error') toast(t('error'))
    renderPlayer()
    if (kind === 'track' || state.tab === 'queue') scheduleRender()
  })

  async function load() {
    state.failed = false
    render()
    try {
      const res = await fetch(LIST_URL, { signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error(String(res.status))
      library.set(await res.json())
      player.prime()
      renderPlayer()
    } catch {
      state.failed = true
    }
    render()
  }

  applyLabels()
  load()
}
