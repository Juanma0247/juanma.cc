import { LS, writeLocal } from './config.js'
import { openSession, popupClosed } from './session.js'
import { deleteThread, getThread, markSeen, sendAsVisitor, signature, unreadByVisitor, watchMessages, watchThread } from './store.js'
import { identityPicker, readIdentity } from './composer.js'
import { createConversation } from './conversation.js'
import { avatar, esc } from './views.js'
import { icon } from './icons.js'
import { t } from './i18n.js'

// juanma.cc/chat: the private conversation of one visitor with the owner. No
// account is created until the first message is sent.
export function mountVisitorChat(root, { onOwner }) {
  root.classList.add('nt', 'ch', 'vc', 'no-katex')
  root.innerHTML = `
    <div class="vc-shell">
      <header class="vc-head">
        ${avatar({ kind: 'owner' })}
        <div class="vc-head__text"><h1 class="nt-status-text">Juanma</h1><p>${icon('lock')}<span data-t="chatSub"></span></p></div>
        <button type="button" class="nt-icon" data-act="delete" hidden>${icon('trash')}</button>
      </header>
      <div class="vc-main">
        <div class="vc-intro" data-intro hidden><span class="nt-gate__icon">${icon('chat')}</span><h2 data-t="chatIntro"></h2><p data-t="chatIntroText"></p></div>
      </div>
      <footer class="vc-foot"><div data-identity></div><p class="ch-hint" data-hint></p></footer>
    </div>
    <div class="nt-toast" data-toast role="status" hidden></div>`
  const $ = s => root.querySelector(s)
  const intro = $('[data-intro]')
  let session = null
  let stops = []
  let uid = null
  let thread = null
  let messages = []

  let toastTimer = 0
  function toast(msg) {
    $('[data-toast]').textContent = msg
    $('[data-toast]').hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { $('[data-toast]').hidden = true }, 4000)
  }

  const ready = openSession().then(s => {
    session = s
    if (s.isOwner) { onOwner(); return s }
    s.onChange(() => { if (s.isOwner) onOwner(); else follow() })
    follow()
    return s
  })
  ready.catch(() => { root.dataset.status = 'error' })

  const picker = identityPicker({
    onChange: labels,
    onSignOut: async () => (await ready).signOut(),
    async onGoogle() {
      const s = await ready
      try {
        const user = await s.google(async () => !thread || confirm(t('googleConflict')))
        return user ? user.displayName || user.email : null
      } catch (err) {
        if (!popupClosed(err)) toast(t('googleError'))
        return null
      }
    },
  })
  const talk = createConversation({
    me: 'visitor',
    draftKey: LS.chatDraft,
    onError: err => toast(t(err?.message === 'needName' ? 'needName' : 'sendError')),
    async onSend(text) {
      const s = await ready
      const identity = picker.value
      if (identity.mode === 'name' && !identity.name.trim()) throw new Error('needName')
      if (identity.mode === 'google' && (!s.user || s.user.isAnonymous)) {
        picker.set({ mode: 'anon', account: '' })
        throw new Error('google session expired')
      }
      const user = await s.ensureUser()
      await sendAsVisitor(s.db, user, text, signature(user, identity))
      writeLocal(LS.hasChat, 1)
      follow()
    },
  })
  $('.vc-main').append(talk.log)
  $('.vc-foot').prepend(talk.form)
  $('[data-identity]').append(picker.el)
  talk.draft(LS.chatDraft)

  function labels() {
    root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    const del = $('[data-act="delete"]')
    del.title = t('deleteChat')
    del.setAttribute('aria-label', t('deleteChat'))
    $('[data-hint]').textContent = t(readIdentity().mode === 'google' ? 'hintPrivateGoogle' : 'keepAnon')
  }

  function render() {
    intro.hidden = messages.length > 0
    talk.log.hidden = !messages.length
    $('[data-act="delete"]').hidden = !thread
    talk.render(messages)
    seen()
  }
  const seen = () => { if (uid && !document.hidden && unreadByVisitor(thread)) markSeen(session.db, uid, 'visitor').catch(() => {}) }

  function follow() {
    const next = session.user?.uid ?? null
    if (next && next === uid) return
    stops.forEach(fn => fn())
    stops = []
    uid = next
    thread = null
    messages = []
    root.dataset.status = 'synced'
    render()
    if (!uid) return
    const fail = () => { root.dataset.status = 'error' }
    stops = [
      watchThread(session.db, uid, th => { thread = th; $('[data-act="delete"]').hidden = !th; seen() }, fail),
      watchMessages(session.db, uid, list => { messages = list; render() }, fail),
    ]
  }

  root.addEventListener('click', async e => {
    if (!e.target.closest('[data-act="delete"]') || !uid || !confirm(t('deleteChatConfirm'))) return
    try {
      if (await getThread(session.db, uid)) await deleteThread(session.db, uid)
      writeLocal(LS.hasChat, null)
      toast(t('chatDeleted'))
    } catch { toast(t('actionError')) }
  })
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('langchanged', () => { labels(); talk.label(); picker.refresh(); render() })
  root.dataset.status = 'loading'
  labels()
}
