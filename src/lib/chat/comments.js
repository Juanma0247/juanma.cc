import { LS, fetchComments, readLocal, writeLocal } from './config.js'
import { createComposer } from './composer.js'
import { icon } from './icons.js'
import { markdown } from './markdown.js'
import { author, avatar, esc, toTree, when } from './views.js'
import { t } from './i18n.js'

const PAGE = 8
const IDEAS = [1, 2, 3, 4]
const MINE_DAYS = 60

// Public comments of juanma.cc/about. Reading them is a plain request; the
// Firebase SDK (session and live updates) loads when someone is about to
// write, or at once for the owner and for whoever has a comment in review.
export function mountComments(root, { chatHref = '/chat' } = {}) {
  root.classList.add('ch', 'cm', 'no-katex')
  root.innerHTML = `
    <div data-composer></div>
    <div class="cm-ideas" data-ideas></div>
    <div class="cm-notice" data-notice role="status" hidden></div>
    <p class="cm-count" data-count hidden></p>
    <div class="cm-list" data-list><div class="cm-skel skel"></div><div class="cm-skel skel"></div></div>
    <button type="button" class="ch-btn cm-more" data-act="more" hidden></button>`
  const $ = s => root.querySelector(s)

  let list = null
  let failed = false
  let shown = PAGE
  let mine = readLocal(LS.mine, []).filter(c => Date.now() - c.at < MINE_DAYS * 864e5)
  let session = null
  let opening = null
  let composer = null
  let replying = null

  // ---------- session ----------
  function open() {
    opening ??= Promise.all([import('./session.js'), import('./store.js')]).then(async ([s, store]) => {
      session = { ...store, s: await s.openSession(), popupClosed: s.popupClosed }
      session.store = store
      store.watchComments(session.s.db, next => { list = next; failed = false; render() }, () => {})
      let owner = session.s.isOwner
      session.s.onChange(() => {
        if (owner === session.s.isOwner) return
        owner = session.s.isOwner
        buildComposer()
        render()
      })
      if (owner) buildComposer()
      checkMine()
      return session
    }).catch(err => { opening = null; throw err })
    return opening
  }

  async function checkMine() {
    const states = await Promise.all(mine.filter(c => c.pending).map(async c => [c.id, await session.store.commentState(session.s.db, c.id).catch(() => 'pending')]))
    for (const [id, state] of states) {
      const c = mine.find(m => m.id === id)
      if (state === 'public') c.pending = false
      if (state === 'gone') mine = mine.filter(m => m.id !== id)
    }
    if (states.length) { saveMine(); render() }
  }
  const saveMine = () => writeLocal(LS.mine, mine.length ? mine : null)

  async function onGoogle() {
    try {
      const { s, store } = await open()
      const user = await s.google(async () => {
        const thread = await store.getThread(s.db, s.user.uid).catch(() => null)
        return !thread || confirm(t('googleConflict'))
      })
      return user ? user.displayName || user.email : null
    } catch (err) {
      if (!session?.popupClosed(err)) notice(t('googleError'), true)
      return null
    }
  }

  async function submit({ text, isPrivate, identity }, parent) {
    const { s, store } = await open()
    if (s.isOwner) return store.postAsOwner(s.db, { text, parent })
    // The stored choice may outlive the Google session it was made with.
    if (identity.mode === 'google' && (!s.user || s.user.isAnonymous) && !(await onGoogle())) throw new Error('not signed in')
    const user = await s.ensureUser()
    const sign = store.signature(user, identity)
    if (isPrivate) {
      await store.sendAsVisitor(s.db, user, text, sign)
      writeLocal(LS.hasChat, 1)
      notice(`${esc(t('sentPrivate'))} <a class="ch-btn" href="${esc(chatHref)}">${icon('chat')}${esc(t('openChat'))}</a>`)
      return
    }
    const { comment, pending } = await store.postComment(s.db, user, { text, parent, sign })
    mine = [{ id: comment.id, at: comment.at, kind: sign.kind, name: sign.name, photo: sign.photo, text, parent, pending }, ...mine]
    saveMine()
    notice(esc(t(pending ? 'sentReview' : 'sentPublic')))
    if (parent) { replying = null }
    render()
  }

  // ---------- view ----------
  function notice(html, isError = false) {
    const el = $('[data-notice]')
    el.innerHTML = html
    el.classList.toggle('is-error', isError)
    el.hidden = false
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  function buildComposer() {
    composer = createComposer({ owner: !!session?.s.isOwner, onSubmit: data => submit(data), onGoogle, onSignOut: async () => (await open()).s.signOut() })
    $('[data-composer]').replaceChildren(composer.el)
    $('[data-ideas]').hidden = !!session?.s.isOwner
    $('[data-ideas]').innerHTML = `<span>${esc(t('ideas'))}</span>${IDEAS.map(i => `<button type="button" class="ch-chip" data-idea="${i}">${esc(t(`idea${i}`))}</button>`).join('')}`
  }

  function itemHtml(c, isReply) {
    if (c.gone) return `<p class="cm-gone">${esc(t('deleted'))}</p>`
    const own = mine.some(m => m.id === c.id)
    const owner = !!session?.s.isOwner
    const btn = (act, svg, label) => `<button type="button" class="ch-link" data-act="${act}">${icon(svg)}${esc(t(label))}</button>`
    return `
      <div class="cm-item${c.kind === 'owner' ? ' is-owner' : ''}" data-id="${esc(c.id)}">
        ${avatar(c)}
        <div class="cm-item__body">
          <p class="cm-item__head">${author(c)}${when(c.at)}${c.pending ? `<span class="ch-tag">${esc(t('inReview'))}</span>` : ''}</p>
          <div class="md">${markdown(c.text)}</div>
          <p class="cm-item__tools">
            ${isReply || c.pending ? '' : btn('reply', 'reply', 'reply')}
            ${own || owner ? btn('remove', 'trash', 'remove') : ''}
            ${owner && c.kind !== 'owner' ? btn('block', 'block', 'block') : ''}
          </p>
        </div>
      </div>`
  }

  function render() {
    const listEl = $('[data-list]')
    if (failed && !list) {
      listEl.innerHTML = `<p class="cm-empty">${esc(t('loadError'))} <button type="button" class="ch-link" data-act="retry">${esc(t('retry'))}</button></p>`
      return
    }
    if (!list) return
    const known = new Set(list.map(c => c.id))
    const waiting = mine.filter(c => c.pending && !known.has(c.id) && (!c.parent || known.has(c.parent)))
    const tree = toTree([...list, ...waiting])
    const total = list.length
    $('[data-count]').hidden = !total
    $('[data-count]').textContent = total === 1 ? t('one') : t('many', { n: total })

    // The reply being written survives live updates: its node is moved back.
    const active = replying && document.activeElement?.closest('.ch-composer.is-reply') ? document.activeElement : null
    listEl.innerHTML = tree.slice(0, shown).map(c => `
      <article class="cm-thread">
        ${itemHtml(c)}
        <div class="cm-replies">${c.replies.map(r => itemHtml(r, true)).join('')}<div data-slot="${esc(c.id)}"></div></div>
      </article>`).join('') || `<p class="cm-empty">${esc(t('empty'))}</p>`
    if (replying) {
      const slot = listEl.querySelector(`[data-slot="${CSS.escape(replying.id)}"]`)
      if (slot) { slot.append(replying.composer.el); active?.focus() }
      else replying = null
    }
    const more = $('.cm-more')
    more.hidden = tree.length <= shown
    more.textContent = t('more')
  }

  const find = id => list?.find(c => c.id === id) ?? mine.find(c => c.id === id)

  async function act(kind, id) {
    if (kind === 'more') { shown += PAGE * 2; render(); return }
    if (kind === 'retry') { load(); return }
    const c = find(id)
    if (!c) return
    if (kind === 'reply') {
      const close = () => { replying = null; render() }
      replying = { id, composer: createComposer({ owner: !!session?.s.isOwner, reply: true, onCancel: close, onGoogle, onSignOut: async () => (await open()).s.signOut(), onSubmit: async data => { await submit(data, id); close() } }) }
      render()
      replying.composer.focus()
      return
    }
    if (!confirm(t(kind === 'block' ? 'blockConfirm' : 'removeConfirm'))) return
    try {
      const { s, store } = await open()
      if (kind === 'block') { await store.blockAuthor(s.db, c); return }
      const isPending = !!c.pending && !list?.some(x => x.id === id)
      await store.deleteComment(s.db, c, { pending: isPending, replies: s.isOwner ? list.filter(r => r.parent === id) : [] })
      mine = mine.filter(m => m.id !== id)
      saveMine()
      render()
    } catch (err) {
      console.warn(err)
      notice(esc(t('actionError')), true)
    }
  }

  root.addEventListener('click', e => {
    const idea = e.target.closest('[data-idea]')
    if (idea) { composer.insert(t(`idea${idea.dataset.idea}Text`)); return }
    const b = e.target.closest('[data-act]')
    if (b) act(b.dataset.act, b.closest('[data-id]')?.dataset.id)
  })
  // Signing in needs the SDK ready at the click, or the browser blocks the popup.
  const warm = () => open().catch(() => {})
  root.addEventListener('focusin', warm, { once: true })
  root.addEventListener('pointerdown', warm, { once: true })
  $('[data-composer]').addEventListener('pointerenter', warm, { once: true })

  async function load() {
    try {
      const data = await fetchComments()
      if (!list) list = data
      failed = false
    } catch { failed = true }
    render()
  }

  window.addEventListener('langchanged', () => { replying = null; buildComposer(); render() })
  buildComposer()
  load()
  if (localStorage.getItem('site-is-admin') === '1' || mine.some(c => c.pending)) warm()
}
