import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getDatabase, ref, onValue, update } from 'firebase/database'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { icon, GOOGLE } from '../notes/icons.js'
import { createReorder } from '../content/reorder.js'
import { fetchDetail, KINDS, listOf, LISTS, PATHS, TOP, toItems, topOf } from './config.js'
import { createSheet, creditHtml, esc, FILM, posterImg } from './view.js'
import { lang, t } from './i18n.js'

const LS = { user: 'jm-movies-user', cache: 'jm-movies-items', tab: 'jm-movies-tab' }
const TABS = ['seen', 'rec', 'watch', 'top']
// TMDB data is not meant to be kept for long: older entries are read again.
const REFRESH_MS = 150 * 86400000
const REFRESH_MAX = 12

const readJSON = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
const writeJSON = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch {} }

// Movies: search a title, see what it is about and put it on a list. The
// lists are public to read (juanma.cc/about/hobbies/movies) and only the owner
// writes them. `api` is the address of the site for the apps.
export function mountMovies(root, opts) {
  const { firebaseApp, signIn, onHome = null, api = '' } = opts
  const auth = getAuth(firebaseApp)
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)

  root.classList.add('mv', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="nt-gate" hidden>
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${FILM}</span>
        <h2 data-t="title"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate-error hidden data-t="unauthorized"></p>
        <p class="nt-gate__loading" data-gate-loading data-t="loading"></p>
        <button class="nt-btn nt-btn--light" data-act="signin" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        ${onHome ? `<button class="nt-btn" data-act="home" data-gate-home hidden>${icon('apps')}<span data-t="spaceMenu"></span></button>` : ''}
      </div>
    </div>
    <div class="mv-shell" hidden>
      <header class="mv-head" data-topbar>
        ${onHome ? `<button class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
        <h1 class="mv-title nt-status-text" data-t="title"></h1>
        <label class="mv-search">
          ${icon('search')}
          <input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" maxlength="120" data-search data-t-placeholder="search">
          <button class="nt-icon" data-act="clear" data-t-title="clear" hidden>${icon('x')}</button>
        </label>
      </header>
      <nav class="mv-tabs" role="tablist">${TABS.map(x => `<button role="tab" data-tab="${x}"><span data-t="${x}"></span> <b data-count="${x}"></b></button>`).join('')}</nav>
      <div class="mv-scroll" data-scroll></div>
    </div>
    <div class="nt-toast mv-toast" data-toast hidden></div>
  `

  const $ = sel => root.querySelector(sel)
  const els = { gate: $('.nt-gate'), shell: $('.mv-shell'), scroll: $('[data-scroll]'), search: $('[data-search]'), toast: $('[data-toast]') }
  const savedTab = readJSON(LS.tab, 'seen')
  const state = { tab: TABS.includes(savedTab) ? savedTab : 'seen', kind: 'all', query: '', results: null, failed: false }
  let items = []
  let reorders = []
  let toastTimer = 0

  const name = x => x[lang()] || x.es || x.en
  const byId = id => items.find(x => x.id === id)

  function applyLabels(scope = root) {
    scope.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    scope.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', el.title) })
    scope.querySelectorAll('[data-t-placeholder]').forEach(el => { el.placeholder = t(el.dataset.tPlaceholder); el.setAttribute('aria-label', el.placeholder) })
  }

  function toast(msg) {
    // An open sheet covers everything outside it.
    ;(sheet.isOpen() ? sheet.el : root).append(els.toast)
    els.toast.textContent = msg
    els.toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { els.toast.hidden = true }, 2600)
  }

  // ---------- data ----------
  async function call(params) {
    const token = await auth.currentUser?.getIdToken()
    const res = await fetch(`${api}/api/movies?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(String(res.status))
    return res.json()
  }

  const save = changes => update(ref(db), changes).then(() => true, () => { toast(t('saveError')); return false })
  const inList = (x, list) => !!x && (list === 'top' ? !!x.top : list === 'rec' ? !!x.rec : list === 'seen' ? !!x.seen : !x.seen)

  // The lists are not independent: recommended and top 10 imply seen, and «to
  // watch» is everything not seen yet.
  function patchFor(x, list, on) {
    const now = Date.now()
    if (list === 'watch') return on ? { seen: null, rec: null, top: null } : null
    if (list === 'seen') return on ? { seen: x?.seen ?? now } : { seen: null, rec: null, top: null }
    if (list === 'rec') return on ? { seen: x?.seen ?? now, rec: true } : { rec: null }
    return on ? { seen: x?.seen ?? now, top: topOf(items, x.k).length + 1 } : { top: null }
  }

  const records = new Map()
  async function recordOf(entry) {
    if (!records.has(entry.id)) records.set(entry.id, await call({ id: `${entry.k}/${entry.id.slice(1)}` }))
    return records.get(entry.id)
  }

  // Leaving the top closes the gap in its numbering.
  function closeTop(gone, changes) {
    topOf(items, gone.k).filter(x => x.id !== gone.id).forEach((x, i) => { if (x.top !== i + 1) changes[`${PATHS.items}/${x.id}/top`] = i + 1 })
  }

  async function setList(entry, list, on) {
    const known = byId(entry.id)
    if (list === 'top' && on && topOf(items, entry.k).length >= TOP) { toast(t('topFull')); return false }
    const patch = patchFor(known ?? entry, list, on)
    if (!patch) return false
    const changes = {}
    if (known) for (const [k, v] of Object.entries(patch)) changes[`${PATHS.items}/${entry.id}/${k}`] = v
    else {
      let rec
      try { rec = await recordOf(entry) } catch { toast(t('searchError')); return false }
      changes[`${PATHS.items}/${entry.id}`] = { ...rec.item, added: Date.now(), ...patch }
      changes[`${PATHS.details}/${entry.id}`] = rec.detail
    }
    if (known?.top && patch.top === null) closeTop(known, changes)
    if (!(await save(changes))) return false
    if (on) toast(t('saved', { name: name(entry), list: t(list) }))
    return true
  }

  function remove(x) {
    const changes = { [`${PATHS.items}/${x.id}`]: null, [`${PATHS.details}/${x.id}`]: null }
    if (x.top) closeTop(x, changes)
    return save(changes)
  }

  let refreshed = false
  async function refreshOld() {
    if (refreshed || !auth.currentUser) return
    refreshed = true
    const old = items.filter(x => (x.at || x.added || 0) < Date.now() - REFRESH_MS).slice(0, REFRESH_MAX)
    for (const x of old) {
      try {
        const rec = await call({ id: `${x.k}/${x.id.slice(1)}` })
        const changes = { [`${PATHS.details}/${x.id}`]: rec.detail, [`${PATHS.items}/${x.id}/at`]: Date.now() }
        for (const [k, v] of Object.entries(rec.item)) changes[`${PATHS.items}/${x.id}/${k}`] = v
        await update(ref(db), changes)
      } catch { return }
    }
  }

  // ---------- views ----------
  const card = (x, { rank = 0, quick = false } = {}) => `
    <div class="mv-card" data-id="${esc(x.id)}">
      <button class="mv-card__open" data-act="open" aria-label="${esc(t('details', { name: name(x) }))}">
        ${posterImg(x, name(x))}
        ${rank ? `<b class="mv-card__rank">${rank}</b>` : ''}
        ${!rank && x.rec ? `<span class="mv-card__mark" title="${esc(t('rec'))}">${icon('check')}</span>` : ''}
      </button>
      <span class="mv-card__name">${esc(name(x))}</span>
      <span class="mv-card__meta">${esc([x.y, t('kind_' + x.k)].filter(Boolean).join(' · '))}</span>
      ${quick ? (inList(byId(x.id), state.tab)
        ? `<span class="mv-card__in">${icon('check')}${esc(t(state.tab))}</span>`
        : `<button class="nt-btn mv-card__add" data-act="quick">${icon('plus')}<span>${esc(t(state.tab))}</span></button>`) : ''}
    </div>`

  const addButton = () => `<button class="nt-btn nt-btn--primary" data-act="add">${icon('plus')}<span>${esc(t('add'))}</span></button>`

  function resultsHtml() {
    if (state.failed) return `<p class="mv-empty">${esc(t('searchError'))}</p>`
    if (!state.results) return `<p class="mv-empty">${esc(t('searching'))}</p>`
    if (!state.results.length) return `<p class="mv-empty">${esc(t('noResults'))}</p>`
    return `<p class="mv-hint">${esc(t('adding', { list: t(state.tab) }))}</p><div class="mv-grid">${state.results.map(x => card(x, { quick: true })).join('')}</div>`
  }

  function topHtml() {
    return `<div class="mv-bar"><p class="mv-hint">${esc(t('topHint'))}</p>${addButton()}</div>` + KINDS.map(kind => {
      const list = topOf(items, kind)
      return `<section class="mv-top"><h2>${esc(t(kind === 'tv' ? 'topTv' : 'topMovie'))}</h2>
        ${list.length ? '' : `<p class="mv-empty">${esc(t('emptyTop'))}</p>`}
        <div class="mv-grid" data-top="${kind}">${list.map((x, i) => card(x, { rank: i + 1 })).join('')}</div></section>`
    }).join('')
  }

  function listHtml() {
    const list = listOf(items, state.tab).filter(x => state.kind === 'all' || x.k === state.kind)
    return `<div class="mv-bar">
        <div class="mv-seg">${['all', ...KINDS].map(k => `<button data-kind="${k}" class="${state.kind === k ? 'is-active' : ''}">${esc(t(k))}</button>`).join('')}</div>
        ${addButton()}
      </div>
      ${list.length ? `<div class="mv-grid">${list.map(x => card(x)).join('')}</div>` : `<p class="mv-empty">${esc(t('empty'))}</p>`}`
  }

  function dropOn(kind, id, prevId) {
    const list = topOf(items, kind).filter(x => x.id !== id)
    list.splice(prevId ? list.findIndex(x => x.id === prevId) + 1 : 0, 0, byId(id))
    const changes = {}
    list.forEach((x, i) => { if (x.top !== i + 1) changes[`${PATHS.items}/${x.id}/top`] = i + 1 })
    items = items.map(x => { const i = list.findIndex(y => y.id === x.id); return i < 0 ? x : { ...x, top: i + 1 } })
    save(changes)
  }

  function render() {
    if (reorders.some(r => r.active())) return
    reorders.forEach(r => r.destroy())
    reorders = []
    root.querySelectorAll('[data-tab]').forEach(b => {
      const on = b.dataset.tab === state.tab
      b.classList.toggle('is-active', on)
      b.setAttribute('aria-selected', String(on))
    })
    for (const list of LISTS) $(`[data-count="${list}"]`).textContent = listOf(items, list).length || ''
    $('[data-act="clear"]').hidden = !els.search.value
    const keep = els.scroll.scrollTop
    els.scroll.innerHTML = `<div class="mv-section">${state.query ? resultsHtml() : state.tab === 'top' ? topHtml() : listHtml()}${creditHtml()}</div>`
    els.scroll.scrollTop = keep
    els.scroll.querySelectorAll('[data-top]').forEach(grid => {
      reorders.push(createReorder(grid, els.scroll, { ignore: '[data-none]', onDrop: (id, prev) => dropOn(grid.dataset.top, id, prev), onEnd: render }))
    })
  }

  // ---------- search ----------
  let searchTimer = 0
  let searchRun = 0
  function onSearch(now = false) {
    clearTimeout(searchTimer)
    const query = els.search.value.trim()
    if (query === state.query && !state.failed) { render(); return }
    const run = ++searchRun
    Object.assign(state, { query, results: null, failed: false })
    render()
    if (!query) return
    searchTimer = setTimeout(async () => {
      try {
        const results = await call({ q: query })
        if (run === searchRun) state.results = results
      } catch {
        if (run === searchRun) state.failed = true
      }
      if (run === searchRun) { els.scroll.scrollTop = 0; render() }
    }, now ? 0 : 350)
  }
  function clearSearch() {
    els.search.value = ''
    onSearch()
  }
  els.search.addEventListener('input', () => onSearch())
  els.search.addEventListener('keydown', e => { if (e.key === 'Enter') { els.search.blur(); if (!state.results) { state.query = ''; onSearch(true) } } })

  // ---------- details ----------
  const sheet = createSheet(root, {
    detail: async x => (byId(x.id) ? (await fetchDetail(x.id)) ?? (await recordOf(x)).detail : (await recordOf(x)).detail),
    actions: x => {
      const known = byId(x.id)
      return `<div class="mv-sheet__lists">${[...LISTS, 'top'].map(list => {
        const on = !!known && inList(known, list)
        return `<button class="mv-pick${on ? ' is-on' : ''}" data-pick="${list}" aria-pressed="${on}">${icon(on ? 'check' : 'plus')}<span>${esc(t(list))}</span></button>`
      }).join('')}${known ? `<button class="nt-btn nt-btn--ghost mv-sheet__remove" data-remove>${icon('trash')}<span>${esc(t('remove'))}</span></button>` : ''}</div>`
    },
    onAction: async (e, x) => {
      const pick = e.target.closest('[data-pick]')
      if (pick) {
        const list = pick.dataset.pick
        const on = pick.getAttribute('aria-pressed') !== 'true'
        pick.disabled = true
        await setList(x, list, on)
        pick.disabled = false
        sheet.refresh()
        return
      }
      if (e.target.closest('[data-remove]') && confirm(t('removeConfirm', { name: name(x) }))) {
        await remove(byId(x.id))
        sheet.close()
      }
    },
  })

  root.addEventListener('click', async e => {
    const tab = e.target.closest('[data-tab]')
    if (tab) {
      state.tab = tab.dataset.tab
      writeJSON(LS.tab, state.tab)
      if (!state.query) els.scroll.scrollTop = 0
      render()
      return
    }
    const kind = e.target.closest('[data-kind]')
    if (kind) { state.kind = kind.dataset.kind; render(); return }
    const b = e.target.closest('[data-act]')
    if (!b) return
    const id = b.closest('[data-id]')?.dataset.id
    const entry = id ? byId(id) ?? state.results?.find(x => x.id === id) : null
    switch (b.dataset.act) {
      case 'home': onHome?.(); break
      case 'signin': signIn?.(); break
      case 'add': els.search.focus(); break
      case 'clear': clearSearch(); els.search.focus(); break
      case 'open': if (entry) sheet.open(entry); break
      case 'quick':
        if (!entry) break
        b.disabled = true
        await setList(entry, state.tab, true)
        render()
        break
    }
  })

  const onLang = () => { applyLabels(); render() }
  window.addEventListener('langchanged', onLang)

  // ---------- session ----------
  let unsub = null
  function showGate(kind) {
    els.shell.hidden = true
    els.gate.hidden = false
    $('[data-gate-loading]').hidden = kind !== 'loading'
    $('[data-gate-error]').hidden = kind !== 'unauthorized'
    $('[data-act="signin"]').hidden = kind !== 'signedout'
    const gateHome = $('[data-gate-home]')
    if (gateHome) gateHome.hidden = kind !== 'unauthorized'
  }

  function start() {
    els.gate.hidden = true
    els.shell.hidden = false
    if (unsub) return
    root.dataset.status = 'loading'
    unsub = onValue(ref(db, PATHS.items), snap => {
      root.dataset.status = 'synced'
      items = toItems(snap.val())
      writeJSON(LS.cache, items)
      render()
      sheet.refresh()
      refreshOld()
    }, () => { root.dataset.status = 'error' })
  }

  items = readJSON(LS.cache, [])
  applyLabels()
  render()
  if (isAllowed(readJSON(LS.user, null))) start()
  else showGate('loading')

  const unsubAuth = onAuthStateChanged(auth, user => {
    if (!isAllowed(user)) {
      unsub?.()
      unsub = null
      sheet.close()
      try { localStorage.removeItem(LS.user) } catch {}
      showGate(user ? 'unauthorized' : 'signedout')
      return
    }
    writeJSON(LS.user, { email: user.email })
    start()
    refreshOld()
  })

  return {
    back() {
      if (sheet.isOpen()) { sheet.close(); return true }
      if (reorders.some(r => r.active())) { reorders.forEach(r => r.cancel()); return true }
      if (state.query) { clearSearch(); return true }
      return false
    },
    flush() {},
    destroy() {
      unsub?.()
      unsubAuth()
      reorders.forEach(r => r.destroy())
      window.removeEventListener('langchanged', onLang)
    },
  }
}
