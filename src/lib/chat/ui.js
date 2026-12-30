import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { mailHref } from '../core/mail.js'
import { LS } from './config.js'
import {
  approveComment, blockAuthor, deleteComment, deleteThread, markSeen, postAsOwner, sendAsOwner, setBlocked, setModeration,
  unreadByOwner, watchBlocked, watchComments, watchMessages, watchModeration, watchPending, watchThreads,
} from './store.js'
import { createComposer } from './composer.js'
import { createConversation } from './conversation.js'
import { markdown } from './markdown.js'
import { author, avatar, esc, toTree, when } from './views.js'
import { icon, GOOGLE } from './icons.js'
import { t } from './i18n.js'

const LEVELS = [['guests', 'modGuests'], ['all', 'modAll'], ['none', 'modNone']]

// Chat tool of Space: the owner's side of the private chats and the review of
// the comments of juanma.cc/about.
export function mountChat(root, { firebaseApp, signIn, onHome = null }) {
  const auth = getAuth(firebaseApp)
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  root.classList.add('ch', 'ib', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="nt-gate">
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${icon('chat')}</span>
        <h2 data-t="title"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate="unauthorized" hidden data-t="unauthorized"></p>
        <p data-gate="loading" data-t="loading"></p>
        <button type="button" class="nt-btn nt-btn--light" data-act="signin" data-gate="signedout" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        ${onHome ? `<button type="button" class="nt-btn" data-act="home" data-gate="unauthorized" hidden>${icon('apps')}<span data-t="spaceMenu"></span></button>` : ''}
      </div>
    </div>
    <div class="ib-shell" data-view="list" hidden>
      <aside class="ib-side">
        <header class="ib-head" data-topbar>
          ${onHome ? `<button type="button" class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
          <h1 class="ib-title nt-status-text" data-t="title"></h1>
        </header>
        <div class="ib-tabs">
          <button type="button" class="ch-opt" data-tab="chats"><span data-t="chats"></span><i data-n="chats" hidden></i></button>
          <button type="button" class="ch-opt" data-tab="comments"><span data-t="comments"></span><i data-n="comments" hidden></i></button>
        </div>
        <div class="ib-threads" data-threads></div>
      </aside>
      <section class="ib-main">
        <div class="ib-talk" data-panel="talk" hidden>
          <header class="ib-head" data-topbar data-talk-head></header>
        </div>
        <p class="ib-pick" data-panel="pick" data-t="pickChat"></p>
        <div class="ib-comments" data-panel="comments" hidden></div>
      </section>
    </div>
    <div class="nt-toast" data-toast role="status" hidden></div>`

  const $ = s => root.querySelector(s)
  const shell = $('.ib-shell')
  const state = { tab: 'chats', uid: null, threads: [], blocked: new Set(), pending: [], comments: [], level: 'guests', messages: [] }
  let stops = []
  let stopTalk = null
  let replying = null
  let wanted = null

  let toastTimer = 0
  function toast(msg) {
    $('[data-toast]').textContent = msg
    $('[data-toast]').hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { $('[data-toast]').hidden = true }, 3000)
  }
  const run = promise => promise.catch(err => { console.warn(err); toast(t('actionError')) })

  const talk = createConversation({
    me: 'owner',
    draftKey: LS.chatDraft,
    onSend: text => sendAsOwner(db, state.uid, text),
    onError: () => toast(t('sendError')),
  })
  $('[data-panel="talk"]').append(talk.log, talk.form)

  // Anonymous visitors are told apart by the end of their session id.
  const nameOf = th => th.name || `${t('anonName')} · ${th.id.slice(-4)}`

  // ---------- chats ----------
  function renderThreads() {
    $('[data-threads]').innerHTML = state.threads.map(th => `
      <button type="button" class="ib-thread${th.id === state.uid ? ' is-on' : ''}${unreadByOwner(th) ? ' is-unread' : ''}" data-uid="${esc(th.id)}">
        ${avatar(th)}
        <span class="ib-thread__text"><span class="ib-thread__top"><b>${esc(nameOf(th))}</b>${when(th.last)}</span>
        <small>${th.lastFrom === 'owner' ? esc(t('youPrefix')) : ''}${esc(th.lastText)}</small></span>
      </button>`).join('') || `<p class="cm-empty">${esc(t('noChats'))}</p>`
  }

  function renderHead() {
    const th = state.threads.find(x => x.id === state.uid)
    if (!th) return
    const blocked = state.blocked.has(th.id)
    const tool = (act, svg, label) => `<button type="button" class="nt-icon" data-act="${act}" title="${esc(t(label))}" aria-label="${esc(t(label))}">${icon(svg)}</button>`
    $('[data-talk-head]').innerHTML = `
      <button type="button" class="nt-icon ib-back" data-act="back" aria-label="${esc(t('back'))}">${icon('back')}</button>
      ${avatar(th)}
      <div class="ib-who"><p>${author({ ...th, name: nameOf(th) })}${blocked ? `<span class="ch-tag">${esc(t('blocked'))}</span>` : ''}</p>${th.email ? `<small>${esc(th.email)}</small>` : ''}</div>
      ${th.email ? `<a class="nt-icon" href="${esc(mailHref(t('mailSubject'), '', th.email))}" target="_blank" rel="noopener" title="${esc(t('replyMail'))}" aria-label="${esc(t('replyMail'))}">${icon('mail')}</a>` : ''}
      ${tool('block-chat', 'block', blocked ? 'unblock' : 'block')}
      ${tool('delete-chat', 'trash', 'deleteChat')}`
  }

  const visible = () => !document.hidden && document.hasFocus() && !root.closest('[hidden]') && shell.dataset.view === 'talk'
  function seen() {
    const th = state.threads.find(x => x.id === state.uid)
    if (th && state.tab === 'chats' && visible() && unreadByOwner(th)) markSeen(db, th.id, 'owner').catch(() => {})
  }

  function openThread(uid) {
    if (state.uid !== uid) {
      stopTalk?.()
      state.uid = uid
      state.messages = []
      talk.render([])
      talk.draft(`${LS.chatDraft}-${uid}`)
      stopTalk = watchMessages(db, uid, list => { state.messages = list; talk.render(list) }, () => {})
    }
    shell.dataset.view = 'talk'
    render()
    talk.toEnd()
    if (!matchMedia('(pointer: coarse)').matches) talk.focus()
  }

  function closeThread() {
    stopTalk?.()
    stopTalk = null
    state.uid = null
    shell.dataset.view = 'list'
    render()
  }

  // ---------- comments ----------
  function commentHtml(c, { pending = false, isReply = false } = {}) {
    if (c.gone) return `<p class="cm-gone">${esc(t('deleted'))}</p>`
    const btn = (act, svg, label) => `<button type="button" class="ch-link" data-act="${act}">${icon(svg)}${esc(t(label))}</button>`
    return `
      <div class="cm-item${c.kind === 'owner' ? ' is-owner' : ''}" data-id="${esc(c.id)}">
        ${avatar(c)}
        <div class="cm-item__body">
          <p class="cm-item__head">${author(c)}${when(c.at)}</p>
          <div class="md">${markdown(c.text)}</div>
          <p class="cm-item__tools">
            ${pending ? btn('approve', 'check', 'approve') : isReply ? '' : btn('reply', 'reply', 'reply')}
            ${btn('remove', 'trash', 'remove')}
            ${c.kind === 'owner' ? '' : btn('block-author', 'block', 'block')}
          </p>
        </div>
      </div>`
  }

  function renderComments() {
    const panel = $('[data-panel="comments"]')
    const focused = document.activeElement?.closest('.ch-composer') ? document.activeElement : null
    const scroll = panel.scrollTop
    const parentOf = c => state.comments.find(p => p.id === c.parent)
    panel.innerHTML = `
      <div class="ib-comments__in">
        <header class="ib-section"><button type="button" class="nt-icon ib-back" data-act="back" aria-label="${esc(t('back'))}">${icon('back')}</button><h2>${esc(t('toReview'))}</h2></header>
        ${state.pending.map(c => `<article class="cm-thread">${parentOf(c) ? `<p class="cm-context">${icon('reply')}${esc(parentOf(c).name || t('anonName'))}: ${esc(parentOf(c).text.slice(0, 120))}</p>` : ''}${commentHtml(c, { pending: true })}</article>`).join('') || `<p class="cm-empty">${esc(t('nothingPending'))}</p>`}
        <div class="ib-level"><span>${esc(t('moderation'))}</span><div class="ch-opts" role="group">${LEVELS.map(([id, key]) => `<button type="button" class="ch-opt${state.level === id ? ' is-on' : ''}" data-level="${id}" aria-pressed="${state.level === id}">${esc(t(key))}</button>`).join('')}</div></div>
        <header class="ib-section"><h2>${esc(t('published'))}</h2><a class="ch-link" href="https://juanma.cc/about#comments" target="_blank" rel="noopener">${esc(t('openSite'))}</a></header>
        ${toTree(state.comments).map(c => `<article class="cm-thread">${commentHtml(c)}<div class="cm-replies">${c.replies.map(r => commentHtml(r, { isReply: true })).join('')}<div data-slot="${esc(c.id)}"></div></div></article>`).join('') || `<p class="cm-empty">${esc(t('noComments'))}</p>`}
      </div>`
    if (replying) {
      const slot = panel.querySelector(`[data-slot="${CSS.escape(replying.id)}"]`)
      if (slot) { slot.append(replying.composer.el); focused?.focus() } else replying = null
    }
    panel.scrollTop = scroll
  }

  function reply(id) {
    const close = () => { replying = null; renderComments() }
    replying = { id, composer: createComposer({ owner: true, reply: true, onCancel: close, onSubmit: async ({ text }) => { await postAsOwner(db, { text, parent: id }); close() } }) }
    renderComments()
    replying.composer.focus()
  }

  // ---------- shared ----------
  function render() {
    const count = (id, n) => { const el = $(`[data-n="${id}"]`); el.textContent = n; el.hidden = !n }
    count('chats', state.threads.filter(unreadByOwner).length)
    count('comments', state.pending.length)
    root.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('is-on', b.dataset.tab === state.tab); b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab)) })
    const chats = state.tab === 'chats'
    $('[data-panel="talk"]').hidden = !chats || !state.uid
    $('[data-panel="pick"]').hidden = !chats || !!state.uid
    $('[data-panel="comments"]').hidden = chats
    renderThreads()
    if (chats) { renderHead(); seen() } else renderComments()
  }

  function labels() {
    root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    root.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
    talk.label()
    render()
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.uid) { state.tab = 'chats'; openThread(b.dataset.uid); return }
    if (b.dataset.tab) {
      state.tab = b.dataset.tab
      shell.dataset.view = state.tab === 'comments' ? 'talk' : 'list'
      render()
      return
    }
    if (b.dataset.level) { run(setModeration(db, b.dataset.level)); return }
    const id = b.closest('[data-id]')?.dataset.id
    const pending = state.pending.find(c => c.id === id)
    const c = pending ?? state.comments.find(x => x.id === id)
    switch (b.dataset.act) {
      case 'home': onHome?.(); break
      case 'signin': signIn?.(); break
      case 'back': api.back(); break
      case 'reply': reply(id); break
      case 'approve': run(approveComment(db, pending)); break
      case 'remove':
        if (confirm(t('removeConfirm'))) run(deleteComment(db, c, { pending: !!pending, replies: pending ? [] : state.comments.filter(r => r.parent === id) }))
        break
      case 'block-author':
        if (confirm(t('blockConfirm'))) run(blockAuthor(db, c).then(() => toast(t('blocked'))))
        break
      case 'block-chat': {
        const on = !state.blocked.has(state.uid)
        if (!on || confirm(t('blockConfirm'))) run(setBlocked(db, state.uid, on))
        break
      }
      case 'delete-chat':
        if (confirm(t('deleteChatConfirm'))) { const uid = state.uid; closeThread(); run(deleteThread(db, uid)) }
        break
    }
  })

  // ---------- session ----------
  function gate(kind) {
    shell.hidden = !!kind
    $('.nt-gate').hidden = !kind
    root.querySelectorAll('[data-gate]').forEach(el => { el.hidden = el.dataset.gate !== kind })
  }

  function stop() {
    stops.forEach(fn => fn())
    stops = []
    stopTalk?.()
    stopTalk = null
    Object.assign(state, { uid: null, threads: [], pending: [], comments: [], messages: [], blocked: new Set() })
  }

  const stopAuth = onAuthStateChanged(auth, user => {
    stop()
    if (!isAllowed(user)) { gate(user && !user.isAnonymous ? 'unauthorized' : 'signedout'); return }
    gate(null)
    root.dataset.status = 'loading'
    const fail = () => { root.dataset.status = 'error' }
    stops = [
      watchThreads(db, list => {
        root.dataset.status = 'synced'
        state.threads = list
        if (state.uid && !list.some(th => th.id === state.uid)) closeThread()
        else render()
        if (wanted && list.some(th => th.id === wanted)) { openThread(wanted); wanted = null }
      }, fail),
      watchBlocked(db, set => { state.blocked = set; render() }),
      watchPending(db, list => { state.pending = list; render() }, fail),
      watchComments(db, list => { state.comments = list; render() }, fail),
      watchModeration(db, level => { state.level = level; render() }),
    ]
  })
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('focus', seen)
  const onLang = () => { replying = null; labels() }
  window.addEventListener('langchanged', onLang)
  gate('loading')
  labels()

  const api = {
    // From a notification: { kind: 'chat', id: uid } or { kind: 'comment' }.
    // The conversation may not have loaded yet, so it opens when it arrives.
    open({ kind, id }) {
      state.tab = kind === 'comment' ? 'comments' : 'chats'
      if (kind === 'comment') { shell.dataset.view = 'talk'; render() }
      else if (state.threads.some(th => th.id === id)) openThread(id)
      else { wanted = id; render() }
    },
    back() {
      if (replying) { replying = null; renderComments(); return true }
      if (shell.dataset.view === 'talk' && matchMedia('(max-width: 47.99rem)').matches) {
        state.tab = 'chats'
        if (state.uid) closeThread()
        else { shell.dataset.view = 'list'; render() }
        return true
      }
      return false
    },
    flush() {},
    destroy() {
      stop()
      stopAuth()
      document.removeEventListener('visibilitychange', seen)
      window.removeEventListener('focus', seen)
      window.removeEventListener('langchanged', onLang)
    },
  }
  return api
}
