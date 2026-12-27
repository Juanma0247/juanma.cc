import { LS, readLocal } from './config.js'

// Marks the "private chat" links when an answer is waiting. Only visitors who
// already have a conversation download the SDK, once the page is idle.
export function markReplies(links) {
  if (!links.length || !readLocal(LS.hasChat, 0)) return
  window.afterLoad(async () => {
    try {
      const [{ openSession }, { getThread, unreadByVisitor }] = await Promise.all([import('./session.js'), import('./store.js')])
      const s = await openSession()
      if (!s.user || s.isOwner) return
      const unread = unreadByVisitor(await getThread(s.db, s.user.uid))
      links.forEach(a => a.classList.toggle('has-reply', unread))
    } catch (err) { console.warn(err) }
  })
}
