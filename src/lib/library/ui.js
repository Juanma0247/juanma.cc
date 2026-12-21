import { getAuth, onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth'
import { getDatabase, ref, onValue } from 'firebase/database'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { python } from '@codemirror/lang-python'
import { syntaxHighlighting, HighlightStyle, indentUnit, bracketMatching, indentOnInput, foldGutter, foldKeymap } from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { tags } from '@lezer/highlight'
import { FIREBASE_CONFIG, MAIN_ID, MAX_SIZE, ID_RE, SITE, isAllowed, fileUrl, installLine, toId } from './config.js'
import { LibraryStore } from './store.js'
import { t, currentLang } from './i18n.js'
import { icon, GOOGLE } from './icons.js'

const LS = {
  user: 'jm-library-user',
  file: 'jm-library-file',
  drafts: 'jm-library-drafts',
}

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier, tags.controlKeyword, tags.definitionKeyword], color: 'var(--nt-k1)' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: 'var(--nt-k2)' },
  { tag: [tags.number, tags.bool, tags.atom, tags.null], color: 'var(--nt-k3)' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--nt-muted)', fontStyle: 'italic' },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.function(tags.variableName), tags.className, tags.typeName], color: 'var(--nt-k4)' },
  { tag: [tags.propertyName, tags.self, tags.special(tags.variableName)], color: 'var(--nt-k5)' },
  { tag: tags.meta, color: 'var(--nt-k3)' },
])

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

function formatSize(n) {
  if (n < 1024) return `${n} B`
  return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`
}

export function mountLibrary(root, opts) {
  const {
    firebaseApp,
    signIn,
    signOut,
    onHome = null,
    notesHref = '',
    musicHref = '',
  } = opts

  const auth = getAuth(firebaseApp)
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  const store = new LibraryStore(db)
  const wide = window.matchMedia('(min-width: 48rem)')

  const state = {
    current: localStorage.getItem(LS.file) || MAIN_ID,
    online: false,
    saving: false,
    error: false,
    notice: null,
    seeding: false,
  }
  const editors = new Map()
  const base = new Map()
  const known = new Map()
  let drafts = readJSON(LS.drafts, {})

  root.classList.add('lb', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="nt-gate" hidden>
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${icon('library')}</span>
        <h2 data-t="gateTitle"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate-error hidden data-t="unauthorized"></p>
        <p class="nt-gate__loading" data-gate-loading data-t="loading"></p>
        <button class="nt-btn nt-btn--light" data-act="signin" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        <button class="nt-btn" data-act="signout" data-gate-signout hidden><span data-t="signOut"></span></button>
      </div>
    </div>
    <div class="lb-shell" hidden>
      <header class="lb-head">
        <div class="lb-head__row">
          ${onHome ? `<button class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
          <h1 class="lb-title nt-status-text" data-t="title"></h1>
          <nav class="lb-files" role="tablist" data-t-aria-label="files" data-files></nav>
          <button class="nt-icon" data-act="new" data-t-title="newFile">${icon('plus')}</button>
          ${notesHref ? `<a class="nt-icon lb-wide" href="${notesHref}" data-t-title="notes">${icon('note')}</a>` : ''}
          ${musicHref ? `<a class="nt-icon lb-wide" href="${musicHref}" data-t-title="music">${icon('music')}</a>` : ''}
          <button class="nt-icon" data-act="menu" data-t-title="more">${icon('more')}</button>
        </div>
        <div class="lb-info">
          <a class="lb-url" data-url target="_blank" rel="noopener"></a>
          <button class="nt-icon lb-sm" data-act="copy-url" data-t-title="copyUrl">${icon('copy')}</button>
          <button class="nt-icon lb-sm" data-act="copy-install" data-t-title="copyInstall">${icon('terminal')}</button>
          <span class="lb-meta" data-meta></span>
          <button class="nt-btn nt-btn--primary lb-save" data-act="save">${icon('save')}<span data-t="save"></span></button>
        </div>
        <div class="lb-notice" data-notice hidden>
          <span data-t="remoteChanged"></span>
          <button class="nt-btn" data-act="load-remote"><span data-t="loadRemote"></span></button>
          <button class="nt-btn nt-btn--ghost" data-act="keep-mine"><span data-t="keepMine"></span></button>
        </div>
      </header>
      <div class="lb-editor" data-editor></div>
    </div>
    <div class="lb-scrim" data-scrim hidden></div>
    <div class="nt-menu lb-menu" data-menu hidden role="menu"></div>
    <dialog class="nt-dialog lb-dialog" data-dialog></dialog>
    <div class="nt-toast" data-toast hidden></div>
    <span class="nt-sr" aria-live="polite" data-live></span>
  `

  const $ = sel => root.querySelector(sel)
  const els = {
    gate: $('.nt-gate'),
    shell: $('.lb-shell'),
    files: $('[data-files]'),
    url: $('[data-url]'),
    meta: $('[data-meta]'),
    save: $('[data-act="save"]'),
    notice: $('[data-notice]'),
    editor: $('[data-editor]'),
    menu: $('[data-menu]'),
    scrim: $('[data-scrim]'),
    dialog: $('[data-dialog]'),
    toast: $('[data-toast]'),
  }

  function applyLabels(scope = root) {
    scope.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    scope.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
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

  // ---------- editor ----------
  let draftTimer = 0
  const extensions = [
    lineNumbers(),
    foldGutter(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    python(),
    indentUnit.of('    '),
    EditorState.tabSize.of(4),
    syntaxHighlighting(highlight),
    keymap.of([
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...searchKeymap,
      ...historyKeymap,
      ...foldKeymap,
      indentWithTab,
    ]),
    EditorView.updateListener.of(update => {
      if (!update.docChanged) return
      clearTimeout(draftTimer)
      draftTimer = setTimeout(persistDraft, 400)
      renderInfo()
      renderFiles()
    }),
  ]

  const view = new EditorView({ parent: els.editor, state: EditorState.create({ doc: '', extensions }) })

  const docOf = id => editors.has(id) ? (id === state.current ? view.state : editors.get(id)).doc.toString() : null
  const savedOf = id => store.files[id]?.content ?? ''
  const isDirty = id => {
    const doc = docOf(id)
    return doc !== null && store.files[id] !== undefined && doc !== savedOf(id)
  }

  function stateFor(id) {
    const saved = savedOf(id)
    const draft = drafts[id]
    const useDraft = draft && typeof draft.content === 'string' && draft.content !== saved
    base.set(id, useDraft ? draft.base : store.files[id]?.updated)
    known.set(id, saved)
    return EditorState.create({ doc: useDraft ? draft.content : saved, extensions })
  }

  function replaceDoc(id, text) {
    if (id === state.current) {
      const head = Math.min(view.state.selection.main.head, text.length)
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: head } })
    } else {
      editors.delete(id)
    }
  }

  function persistDraft() {
    clearTimeout(draftTimer)
    for (const id of new Set([state.current, ...editors.keys()])) {
      if (!store.files[id]) continue
      const doc = docOf(id)
      if (doc !== null && doc !== savedOf(id)) drafts[id] = { content: doc, base: base.get(id) ?? null }
      else delete drafts[id]
    }
    try { localStorage.setItem(LS.drafts, JSON.stringify(drafts)) } catch {}
  }

  function openFile(id) {
    if (!store.files[id]) id = store.files[MAIN_ID] ? MAIN_ID : Object.keys(store.files)[0]
    if (!id) return
    if (state.current !== id && editors.has(state.current)) editors.set(state.current, view.state)
    state.current = id
    try { localStorage.setItem(LS.file, id) } catch {}
    view.setState(editors.get(id) ?? stateFor(id))
    editors.set(id, view.state)
    state.notice = null
    render()
  }

  // ---------- rendering ----------
  function sortedIds() {
    return Object.keys(store.files).sort((a, b) => (a === MAIN_ID ? -1 : b === MAIN_ID ? 1 : a.localeCompare(b)))
  }

  function renderFiles() {
    els.files.innerHTML = sortedIds().map(id => `
      <button role="tab" class="lb-file${id === state.current ? ' is-on' : ''}" data-file="${esc(id)}" aria-selected="${id === state.current}">
        ${icon('python')}<span>${esc(id)}.py</span>${isDirty(id) ? '<i class="lb-dot" aria-hidden="true"></i>' : ''}
      </button>`).join('')
  }

  function relative(ms) {
    const s = Math.round((ms - Date.now()) / 1000)
    if (Math.abs(s) < 45) return t('justNow')
    const rtf = new Intl.RelativeTimeFormat(currentLang(), { numeric: 'auto' })
    const units = [['day', 86400], ['hour', 3600], ['minute', 60]]
    for (const [unit, size] of units) if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), unit)
    return t('justNow')
  }

  function renderInfo() {
    const id = state.current
    const file = store.files[id]
    const url = fileUrl(id)
    els.url.href = url
    els.url.textContent = url.replace(/^https?:\/\//, '')
    const doc = view.state.doc
    const dirty = isDirty(id)
    const parts = [t('lines', { n: doc.lines }), formatSize(new Blob([doc.toString()]).size)]
    if (state.saving) parts.push(t('saving'))
    else if (dirty) parts.push(t('unsaved'))
    else parts.push(file?.updated ? t('savedAgo', { when: relative(file.updated) }) : t('never'))
    els.meta.textContent = parts.join(' · ')
    els.save.disabled = !dirty || state.saving
    els.notice.hidden = state.notice !== id
    renderStatus()
  }

  function renderStatus() {
    let status = 'synced'
    if (!store.fresh) status = 'loading'
    else if (state.error) status = 'error'
    else if (!state.online) status = 'offline'
    else if (state.saving || isDirty(state.current)) status = 'saving'
    root.dataset.status = status
  }

  function render() {
    renderFiles()
    renderInfo()
  }

  setInterval(() => { if (!document.hidden && !els.shell.hidden) renderInfo() }, 30000)

  // ---------- data ----------
  async function seedMain() {
    if (state.seeding) return
    state.seeding = true
    try {
      const res = await fetch(`${SITE}/juanma.py`, { cache: 'no-store' })
      if (!res.ok) throw new Error(res.status)
      const text = await res.text()
      if (!store.files[MAIN_ID]) await store.save(MAIN_ID, text)
    } catch {
      state.seeding = false
    }
  }

  function onFiles(files, err) {
    if (err) { state.error = true; renderStatus(); return }
    state.error = false
    if (!files[MAIN_ID] && store.fresh) seedMain()
    for (const id of [...editors.keys()]) {
      if (!files[id]) { editors.delete(id); known.delete(id); delete drafts[id]; continue }
      const remote = files[id].content ?? ''
      const doc = docOf(id)
      if (doc === remote) {
        base.set(id, files[id].updated)
        known.set(id, remote)
        if (state.notice === id) state.notice = null
      } else if (doc === known.get(id)) {
        base.set(id, files[id].updated)
        known.set(id, remote)
        replaceDoc(id, remote)
      } else if (base.get(id) !== files[id].updated) {
        state.notice = id
      }
    }
    persistDraft()
    if (!files[state.current] || !editors.has(state.current)) openFile(state.current)
    else render()
  }

  async function save({ force = false } = {}) {
    const id = state.current
    if (!isDirty(id) || state.saving) return
    const text = view.state.doc.toString()
    if (text.length > MAX_SIZE) { toast(t('saveError')); return }
    if (!force && store.files[id] && base.get(id) !== store.files[id].updated) {
      const ok = await confirmDialog(t('overwriteConfirm'), t('replace'))
      if (!ok) return
    }
    state.saving = true
    renderInfo()
    try {
      const at = await store.save(id, text)
      base.set(id, at)
      known.set(id, text)
      if (state.notice === id) state.notice = null
      persistDraft()
      toast(t('saved'))
    } catch {
      toast(state.online ? t('saveError') : t('offline'))
    } finally {
      state.saving = false
      render()
    }
  }

  // ---------- menus and dialogs ----------
  let menuItems = []
  function openMenu(anchor, items) {
    menuItems = items.filter(Boolean)
    els.menu.innerHTML = menuItems.map((it, i) => it === '-' ? '<hr>' : `
      <button role="menuitem" data-menu-i="${i}" class="${it.danger ? 'is-danger' : ''}">${icon(it.icon)}<span>${esc(it.label)}</span></button>`).join('')
    els.menu.hidden = false
    els.scrim.hidden = false
    const sheet = !wide.matches
    els.menu.classList.toggle('is-sheet', sheet)
    if (sheet) {
      els.menu.style.left = els.menu.style.top = ''
      return
    }
    const r = anchor.getBoundingClientRect()
    const host = root.getBoundingClientRect()
    let left = r.right - host.left - els.menu.offsetWidth
    if (left < 8) left = 8
    els.menu.style.left = `${left}px`
    els.menu.style.top = `${r.bottom - host.top + 4}px`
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

  function showDialog(html) {
    els.dialog.innerHTML = html
    applyLabels(els.dialog)
    if (!els.dialog.open) els.dialog.showModal()
  }

  function confirmDialog(msg, okLabel, danger = false) {
    return new Promise(resolve => {
      showDialog(`
        <form method="dialog" class="nt-dialog__form">
          <p class="nt-dialog__msg">${esc(msg)}</p>
          <div class="nt-dialog__actions">
            <button class="nt-btn nt-btn--ghost" value="no" data-t="cancel"></button>
            <button class="nt-btn ${danger ? 'nt-btn--danger' : 'nt-btn--primary'}" value="yes">${esc(okLabel)}</button>
          </div>
        </form>`)
      els.dialog.addEventListener('close', () => resolve(els.dialog.returnValue === 'yes'), { once: true })
    })
  }

  function newFileDialog() {
    showDialog(`
      <form method="dialog" class="nt-dialog__form" data-new-form>
        <h2 class="nt-dialog__title">${icon('python')}<span data-t="newFile"></span></h2>
        <label class="nt-dialog__label"><span data-t="newFileName"></span>
          <input class="nt-input" name="name" autocomplete="off" spellcheck="false" required maxlength="44" placeholder="utils">
        </label>
        <p class="lb-hint" data-t="newFileHint"></p>
        <p class="lb-hint lb-hint--error" data-new-error hidden></p>
        <div class="nt-dialog__actions">
          <button class="nt-btn nt-btn--ghost" value="cancel" formnovalidate data-t="cancel"></button>
          <button class="nt-btn nt-btn--primary" value="create" data-t="create"></button>
        </div>
      </form>`)
    const form = els.dialog.querySelector('[data-new-form]')
    const input = form.elements.name
    const error = form.querySelector('[data-new-error]')
    input.focus()
    form.addEventListener('submit', async e => {
      if (e.submitter?.value !== 'create') return
      e.preventDefault()
      const id = toId(input.value)
      const fail = msg => { error.textContent = msg; error.hidden = false }
      if (!ID_RE.test(id)) return fail(t('invalidName'))
      if (store.files[id]) return fail(t('exists'))
      try {
        await store.save(id, `# exec(__import__('requests').get('${fileUrl(id)}').text)\n\n`)
        els.dialog.close()
        openFile(id)
        view.focus()
      } catch {
        fail(t('saveError'))
      }
    })
  }

  async function historyDialog() {
    const id = state.current
    showDialog(`<div class="nt-dialog__form"><h2 class="nt-dialog__title">${icon('history')}<span data-t="history"></span></h2><p class="lb-hint" data-t="loading"></p></div>`)
    let list = []
    try { list = await store.history(id) } catch {}
    if (!els.dialog.open) return
    const fmt = new Intl.DateTimeFormat(currentLang(), { dateStyle: 'medium', timeStyle: 'short' })
    showDialog(`
      <div class="nt-dialog__form">
        <h2 class="nt-dialog__title">${icon('history')}<span data-t="history"></span></h2>
        <p class="lb-hint" data-t="${list.length ? 'historyHint' : 'historyEmpty'}"></p>
        ${list.length ? `<ul class="lb-history">${list.map((v, i) => `
          <li>
            <span><b>${esc(fmt.format(new Date(v.updated)))}</b><small>${t('lines', { n: (v.content.match(/\n/g)?.length ?? 0) + 1 })} · ${formatSize(v.content.length)}</small></span>
            <button class="nt-btn" data-load="${i}" data-t="load"></button>
          </li>`).join('')}</ul>` : ''}
        <div class="nt-dialog__actions"><button class="nt-btn nt-btn--ghost" data-close data-t="close"></button></div>
      </div>`)
    els.dialog.querySelector('[data-close]').addEventListener('click', () => els.dialog.close())
    els.dialog.querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
      const v = list[+b.dataset.load]
      els.dialog.close()
      if (id !== state.current) return
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v.content } })
      toast(t('loaded'))
    }))
  }

  function helpDialog() {
    showDialog(`
      <div class="nt-dialog__form">
        <h2 class="nt-dialog__title">${icon('help')}<span data-t="help"></span></h2>
        <ul class="nt-help">${t('helpItems').map(item => `<li>${icon('python')}<span>${esc(item)}</span></li>`).join('')}</ul>
        <div class="nt-dialog__actions"><button class="nt-btn nt-btn--ghost" data-close data-t="close"></button></div>
      </div>`)
    els.dialog.querySelector('[data-close]').addEventListener('click', () => els.dialog.close())
  }

  function download() {
    const blob = new Blob([view.state.doc.toString()], { type: 'text/x-python' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${state.current}.py`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch {}
  }

  function mainMenu(anchor) {
    const id = state.current
    openMenu(anchor, [
      { icon: 'external', label: t('openRaw'), run: () => window.open(fileUrl(id), '_blank', 'noopener') },
      { icon: 'history', label: t('history'), run: historyDialog },
      { icon: 'download', label: t('download'), run: download },
      isDirty(id) && { icon: 'undo', label: t('revert'), run: async () => {
        if (await confirmDialog(t('revertConfirm'), t('discard'), true)) {
          known.set(id, savedOf(id))
          base.set(id, store.files[id]?.updated)
          replaceDoc(id, savedOf(id))
          state.notice = null
          persistDraft()
          render()
        }
      } },
      notesHref && !wide.matches && { icon: 'note', label: t('notes'), run: () => { location.href = notesHref } },
      musicHref && !wide.matches && { icon: 'music', label: t('music'), run: () => { location.href = musicHref } },
      { icon: 'help', label: t('help'), run: helpDialog },
      id !== MAIN_ID && '-',
      id !== MAIN_ID && { icon: 'trash', label: t('delete'), danger: true, run: async () => {
        if (!(await confirmDialog(t('deleteConfirm', { name: `${id}.py` }), t('delete'), true))) return
        try {
          await store.remove(id)
          editors.delete(id)
          delete drafts[id]
          persistDraft()
          toast(t('deleted'))
        } catch { toast(t('saveError')) }
      } },
      '-',
      { icon: 'logout', label: t('signOut'), run: doSignOut },
    ])
  }

  // ---------- events ----------
  root.addEventListener('click', e => {
    const tab = e.target.closest('[data-file]')
    if (tab) { openFile(tab.dataset.file); return }
    const b = e.target.closest('[data-act]')
    if (!b) return
    switch (b.dataset.act) {
      case 'signin': signIn?.(); break
      case 'signout': doSignOut(); break
      case 'home': persistDraft(); onHome?.(); break
      case 'new': newFileDialog(); break
      case 'menu': mainMenu(b); break
      case 'save': save(); break
      case 'copy-url': copy(fileUrl(state.current)); break
      case 'copy-install': copy(installLine(state.current)); break
      case 'load-remote':
        known.set(state.current, savedOf(state.current))
        base.set(state.current, store.files[state.current]?.updated)
        replaceDoc(state.current, savedOf(state.current))
        state.notice = null
        persistDraft()
        render()
        break
      case 'keep-mine':
        state.notice = null
        render()
        break
    }
  })

  function onKey(e) {
    if (els.shell.hidden || root.closest('[hidden]')) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() }
    if (e.key === 'Escape' && !els.menu.hidden) closeMenu()
  }
  window.addEventListener('keydown', onKey)

  function onBeforeUnload(e) {
    persistDraft()
    if (Object.keys(store.files).some(isDirty)) { e.preventDefault(); e.returnValue = t('leaveWarning') }
  }
  window.addEventListener('beforeunload', onBeforeUnload)

  function onLang() { applyLabels(); render() }
  window.addEventListener('langchanged', onLang)

  // ---------- session ----------
  let started = false
  let unsubFiles = null
  let unsubConn = null

  function showGate(kind) {
    els.shell.hidden = true
    els.gate.hidden = false
    $('[data-gate-loading]').hidden = kind !== 'loading'
    $('[data-gate-error]').hidden = kind !== 'unauthorized'
    $('[data-act="signin"]').hidden = kind !== 'signedout'
    $('[data-gate-signout]').hidden = kind !== 'unauthorized'
  }

  function startSession() {
    els.gate.hidden = true
    els.shell.hidden = false
    if (started) return
    started = true
    unsubConn = onValue(ref(db, '.info/connected'), snap => { state.online = snap.val() === true; renderStatus() })
    unsubFiles = store.watch(onFiles)
    render()
  }

  function stopSession() {
    if (!started) return
    persistDraft()
    unsubFiles?.()
    unsubConn?.()
    started = false
  }

  async function doSignOut() {
    persistDraft()
    if (signOut) await signOut()
    else await fbSignOut(auth)
  }

  applyLabels()
  renderStatus()
  const cached = readJSON(LS.user, null)
  if (cached && isAllowed(cached)) startSession()
  else showGate('loading')

  const unsubAuth = onAuthStateChanged(auth, user => {
    if (!user || !isAllowed(user)) {
      stopSession()
      try { localStorage.removeItem(LS.user) } catch {}
      showGate(user ? 'unauthorized' : 'signedout')
      return
    }
    try { localStorage.setItem(LS.user, JSON.stringify({ uid: user.uid, email: user.email })) } catch {}
    startSession()
  })

  return {
    back() {
      if (els.dialog.open) { els.dialog.close(); return true }
      if (!els.menu.hidden) { closeMenu(); return true }
      return false
    },
    flush() { persistDraft() },
    destroy() {
      stopSession()
      unsubAuth()
      view.destroy()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('langchanged', onLang)
    },
  }
}
