import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getDatabase, ref, onValue, update } from 'firebase/database'
import { getStorage } from 'firebase/storage'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { icon, GOOGLE } from '../notes/icons.js'
import { byOrder, PATHS, photoSrc, publicEntry, toList } from './photos.js'
import { createReorder } from './reorder.js'
import { uploadPhoto, deleteFiles } from './upload.js'
import { t } from './i18n.js'

const LS_USER = 'jm-content-user'
const LS_CACHE = 'jm-content-photos'

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const shotKey = name => name.match(/(\d{8})_(\d{6})/)?.slice(1).join('_')
const sameShot = (id, name) => !!shotKey(name) && shotKey(id) === shotKey(name)

// Content: the photos of the About me collage. Each one is shown or hidden on
// the site; the public list (content/public/photos) is rewritten in the same
// atomic update as the flag or the order, so the site never sees a
// half-applied change.
export function mountContent(root, opts) {
  const { firebaseApp, signIn, onHome = null } = opts
  const auth = getAuth(firebaseApp)
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  const storage = getStorage(firebaseApp)

  root.classList.add('ct', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="nt-gate" hidden>
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${icon('image')}</span>
        <h2 data-t="gateTitle"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate-error hidden data-t="unauthorized"></p>
        <p class="nt-gate__loading" data-gate-loading data-t="loading"></p>
        <button class="nt-btn nt-btn--light" data-act="signin" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        ${onHome ? `<button class="nt-btn" data-act="home" data-gate-home hidden>${icon('apps')}<span data-t="spaceMenu"></span></button>` : ''}
      </div>
    </div>
    <div class="ct-shell" hidden>
      <header class="ct-head" data-topbar>
        ${onHome ? `<button class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
        <h1 class="ct-title nt-status-text" data-t="title"></h1>
        <button class="nt-btn nt-btn--primary ct-upload" data-act="upload">${icon('upload')}<span data-t="upload"></span></button>
        <input type="file" accept="image/*" multiple hidden data-file>
      </header>
      <div class="ct-scroll">
        <section class="ct-section">
          <div class="ct-intro">
            <h2 data-t="aboutTitle"></h2>
            <p class="ct-desc" data-t="aboutDesc"></p>
          </div>
          <div class="ct-bar">
            <div class="ct-seg" role="tablist">
              <button class="ct-seg__btn is-active" data-filter="all"><span data-t="all"></span> <b data-count="all"></b></button>
              <button class="ct-seg__btn" data-filter="shown"><span data-t="shown"></span> <b data-count="shown"></b></button>
              <button class="ct-seg__btn" data-filter="hidden"><span data-t="hidden"></span> <b data-count="hidden"></b></button>
            </div>
            <div class="ct-bulk">
              <button class="nt-btn ct-chip" data-act="show-all" data-t="showAll"></button>
              <button class="nt-btn ct-chip" data-act="hide-all" data-t="hideAll"></button>
            </div>
          </div>
          <div class="ct-grid" data-grid></div>
          <p class="ct-empty" data-empty hidden data-t="empty"></p>
        </section>
      </div>
      <div class="ct-drop" data-drop hidden><span>${icon('upload')}<b data-t="dropHere"></b></span></div>
      <div class="ct-viewer" data-viewer hidden>
        <img alt="">
        <button class="nt-icon ct-viewer__close" data-act="close-viewer">${icon('x')}</button>
      </div>
    </div>
    <div class="nt-toast" data-toast hidden></div>
  `

  const $ = sel => root.querySelector(sel)
  const els = {
    gate: $('.nt-gate'),
    shell: $('.ct-shell'),
    grid: $('[data-grid]'),
    empty: $('[data-empty]'),
    file: $('[data-file]'),
    drop: $('[data-drop]'),
    viewer: $('[data-viewer]'),
    toast: $('[data-toast]'),
  }

  let photos = []
  let filter = 'all'
  const pending = new Map()

  function applyLabels() {
    root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    root.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
    render()
  }

  let toastTimer = 0
  function toast(msg) {
    els.toast.textContent = msg
    els.toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { els.toast.hidden = true }, 2600)
  }

  const save = changes => update(ref(db), { ...changes, [PATHS.updated]: Date.now() }).catch(() => toast(t('saveError')))

  function visibilityChanges(list, visible) {
    const changes = {}
    for (const p of list) {
      changes[`${PATHS.photos}/${p.id}/visible`] = visible
      changes[`${PATHS.public}/${p.id}`] = visible ? publicEntry(p) : null
    }
    return changes
  }

  // Drops a photo next to its new neighbours in the current view; with a
  // filter on, the photos out of view keep their place around it.
  function movePhoto(id, prevId, nextId) {
    const moved = photos.find(p => p.id === id)
    if (!moved) return
    const list = photos.filter(p => p !== moved)
    const prev = list.findIndex(p => p.id === prevId)
    const next = list.findIndex(p => p.id === nextId)
    if (prev < 0 && next < 0) return
    list.splice(prev >= 0 ? prev + 1 : next, 0, moved)
    const changes = {}
    list.forEach((p, pos) => {
      if (p.pos === pos) return
      changes[`${PATHS.photos}/${p.id}/pos`] = pos
      if (p.visible) changes[`${PATHS.public}/${p.id}/pos`] = pos
    })
    photos = list.map((p, pos) => ({ ...p, pos }))
    save(changes)
  }

  function tileHtml(p) {
    const state = p.visible ? 'isShown' : 'isHidden'
    return `
      <div class="ct-tile${p.visible ? '' : ' is-off'}" data-id="${esc(p.id)}">
        <button class="ct-tile__toggle" data-act="toggle" aria-pressed="${p.visible ? 'true' : 'false'}" aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown" aria-label="${esc(t(state))}">
          <img src="${esc(photoSrc(p, 's'))}" alt="" loading="lazy" decoding="async" draggable="false">
          <span class="ct-tile__state">${icon(p.visible ? 'eye' : 'eyeOff')}</span>
        </button>
        <div class="ct-tile__tools">
          <button class="ct-tile__tool" data-act="view" title="${esc(t('open'))}" aria-label="${esc(t('open'))}">${icon('expand')}</button>
          <button class="ct-tile__tool" data-act="remove" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}">${icon('trash')}</button>
        </div>
      </div>`
  }

  // Tiles that did not change keep their element, so their photo never blinks.
  const tileEls = new Map()
  function tileEl(p) {
    const html = tileHtml(p)
    const known = tileEls.get(p.id)
    if (known?.html === html) return known.el
    const box = document.createElement('template')
    box.innerHTML = html.trim()
    const el = box.content.firstElementChild
    tileEls.set(p.id, { html, el })
    return el
  }

  function render() {
    if (reorder.active()) return
    const shown = photos.filter(p => p.visible).length
    root.querySelector('[data-count="all"]').textContent = photos.length
    root.querySelector('[data-count="shown"]').textContent = shown
    root.querySelector('[data-count="hidden"]').textContent = photos.length - shown
    root.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('is-active', b.dataset.filter === filter))
    const list = photos.filter(p => filter === 'all' || (filter === 'shown' ? p.visible : !p.visible))
    const uploading = [...pending.values()].map(u => `
      <div class="ct-tile is-uploading"><div class="ct-tile__progress" style="--p:${u.progress}"></div></div>`).join('')
    els.grid.querySelectorAll('.is-uploading').forEach(el => el.remove())
    els.grid.insertAdjacentHTML('afterbegin', uploading)
    const next = list.map(tileEl)
    const wanted = new Set(next)
    els.grid.querySelectorAll('[data-id]').forEach(el => { if (!wanted.has(el)) el.remove() })
    next.forEach((el, i) => {
      const at = els.grid.children[pending.size + i]
      if (at !== el) els.grid.insertBefore(el, at ?? null)
    })
    for (const id of tileEls.keys()) if (!photos.some(p => p.id === id)) tileEls.delete(id)
    els.empty.hidden = list.length > 0 || pending.size > 0
  }

  const reorder = createReorder(els.grid, $('.ct-scroll'), { ignore: '.ct-tile__tools', onDrop: movePhoto, onEnd: render })

  // ---------- upload ----------
  async function uploadFiles(files) {
    const images = [...files].filter(f => f.type.startsWith('image/'))
    await Promise.all(images.map(async file => {
      const key = Symbol(file.name)
      pending.set(key, { progress: 0 })
      render()
      try {
        const { id, record } = await uploadPhoto(storage, file, p => {
          pending.get(key).progress = p
          const bar = els.grid.querySelectorAll('.ct-tile__progress')[[...pending.keys()].indexOf(key)]
          bar?.style.setProperty('--p', p)
        })
        // The same shot already on Cloudinary (same capture second, or its
        // date in the file name) is replaced, keeping whether it is visible.
        const twin = photos.find(p => p.cld && (Math.abs((p.taken ?? 0) - record.taken) < 2000 || sameShot(p.id, file.name)))
        const photo = { ...record, visible: twin ? twin.visible !== false : true }
        if (twin?.pos != null) photo.pos = twin.pos
        const changes = { [`${PATHS.photos}/${id}`]: photo, [`${PATHS.public}/${id}`]: photo.visible ? publicEntry(photo) : null, [PATHS.updated]: Date.now() }
        if (twin) Object.assign(changes, { [`${PATHS.photos}/${twin.id}`]: null, [`${PATHS.public}/${twin.id}`]: null })
        await update(ref(db), changes)
        toast(t('uploaded'))
      } catch {
        toast(t('uploadError', { name: file.name }))
      } finally {
        pending.delete(key)
        render()
      }
    }))
  }

  els.file.addEventListener('change', () => {
    if (els.file.files?.length) uploadFiles(els.file.files)
    els.file.value = ''
  })

  let dragDepth = 0
  const hasFiles = e => [...(e.dataTransfer?.types ?? [])].includes('Files')
  root.addEventListener('dragenter', e => { if (!hasFiles(e) || els.shell.hidden) return; dragDepth++; els.drop.hidden = false })
  root.addEventListener('dragleave', e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) els.drop.hidden = true })
  root.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault() })
  root.addEventListener('drop', e => {
    if (!hasFiles(e)) return
    e.preventDefault()
    dragDepth = 0
    els.drop.hidden = true
    if (!els.shell.hidden) uploadFiles(e.dataTransfer.files)
  })

  // ---------- actions ----------
  function openViewer(p) {
    const img = els.viewer.querySelector('img')
    img.src = photoSrc(p, 's')
    const full = new Image()
    full.onload = () => { if (!els.viewer.hidden) img.src = full.src }
    full.src = photoSrc(p, 'o')
    els.viewer.hidden = false
  }

  root.addEventListener('click', async e => {
    const seg = e.target.closest('[data-filter]')
    if (seg) { filter = seg.dataset.filter; render(); return }
    if (e.target === els.viewer) { els.viewer.hidden = true; return }
    const b = e.target.closest('[data-act]')
    if (!b) return
    const id = b.closest('[data-id]')?.dataset.id
    const photo = id ? photos.find(p => p.id === id) : null
    switch (b.dataset.act) {
      case 'home': onHome?.(); break
      case 'signin': signIn?.(); break
      case 'upload': els.file.click(); break
      case 'close-viewer': els.viewer.hidden = true; break
      case 'show-all': save(visibilityChanges(photos.filter(p => !p.visible), true)); break
      case 'hide-all':
        if (confirm(t('hideAllConfirm'))) save(visibilityChanges(photos.filter(p => p.visible), false))
        break
      case 'toggle':
        if (photo) save(visibilityChanges([photo], !photo.visible))
        break
      case 'view':
        if (photo) openViewer(photo)
        break
      case 'remove':
        if (!photo || !confirm(t(photo.cld ? 'removeCldConfirm' : 'removeConfirm'))) break
        await save({ [`${PATHS.photos}/${photo.id}`]: null, [`${PATHS.public}/${photo.id}`]: null })
        if (!photo.cld) deleteFiles(storage, photo)
        break
    }
  })

  const onKey = e => { if (e.key === 'Escape' && !els.viewer.hidden) els.viewer.hidden = true }
  window.addEventListener('keydown', onKey)
  const onLang = () => applyLabels()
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
    unsub = onValue(ref(db, PATHS.photos), snap => {
      root.dataset.status = 'synced'
      photos = toList(snap.val()).sort(byOrder)
      try { localStorage.setItem(LS_CACHE, JSON.stringify(photos)) } catch {}
      render()
    }, () => { root.dataset.status = 'error' })
  }

  function stop() {
    unsub?.()
    unsub = null
  }

  try { photos = JSON.parse(localStorage.getItem(LS_CACHE)) ?? [] } catch { photos = [] }
  applyLabels()
  let cached = null
  try { cached = JSON.parse(localStorage.getItem(LS_USER)) } catch {}
  if (cached && isAllowed(cached)) start()
  else showGate('loading')

  const unsubAuth = onAuthStateChanged(auth, user => {
    if (!user || !isAllowed(user)) {
      stop()
      reorder.cancel()
      photos = []
      try { localStorage.removeItem(LS_USER); localStorage.removeItem(LS_CACHE) } catch {}
      showGate(user ? 'unauthorized' : 'signedout')
      return
    }
    try { localStorage.setItem(LS_USER, JSON.stringify({ email: user.email })) } catch {}
    start()
  })

  return {
    back() {
      if (reorder.active()) { reorder.cancel(); return true }
      if (!els.viewer.hidden) { els.viewer.hidden = true; return true }
      return false
    },
    flush() {},
    destroy() {
      stop()
      reorder.destroy()
      unsubAuth()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('langchanged', onLang)
    },
  }
}
