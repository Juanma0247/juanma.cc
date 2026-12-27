import { FIREBASE_CONFIG } from '../notes/config.js'

// comments/public/<id>    published comments (public read)
// comments/pending/<id>   waiting for review (owner and author)
// comments/authors/<id>   uid of the author, never public
// chat/threads/<uid>      header of the private chat of a visitor
// chat/messages/<uid>     its messages
// chat/devices/<id>       phones that receive push notifications
// chat/notified/<key>     time of the last message announced
export const PATHS = {
  public: 'comments/public',
  pending: 'comments/pending',
  authors: 'comments/authors',
  limits: 'comments/limits',
  moderation: 'comments/config/moderation',
  threads: 'chat/threads',
  messages: 'chat/messages',
  blocked: 'chat/blocked',
  devices: 'chat/devices',
  notified: 'chat/notified',
}

export const MAX = { comment: 3000, message: 4000, name: 60, comments: 300, messages: 300 }
export const OWNER_NAME = 'Juanma'
export const LS = {
  identity: 'jm-chat-identity',
  mine: 'jm-comments-mine',
  draft: 'jm-comments-draft',
  chatDraft: 'jm-chat-draft',
  hasChat: 'jm-chat-open',
}

const PUBLIC_URL = `${FIREBASE_CONFIG.databaseURL}/${PATHS.public}.json?orderBy=%22at%22&limitToLast=${MAX.comments}`

export const toList = obj => Object.entries(obj ?? {}).map(([id, v]) => ({ ...v, id }))

// Plain request, so reading the comments never downloads the Firebase SDK.
export async function fetchComments() {
  const res = await fetch(PUBLIC_URL, { cache: 'no-store' })
  if (!res.ok) throw new Error(`comments: ${res.status}`)
  return toList(await res.json())
}

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

export function writeLocal(key, value) {
  try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)) } catch {}
}
