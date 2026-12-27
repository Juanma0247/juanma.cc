import { ref, child, push, update, get, onValue, query, orderByChild, orderByKey, limitToLast, serverTimestamp } from 'firebase/database'
import { MAX, OWNER_NAME, PATHS, toList } from './config.js'

const newId = db => push(child(ref(db), PATHS.public)).key
const photoOf = user => (user.photoURL?.startsWith('https://lh3.googleusercontent.com/') ? user.photoURL : null)
const excerpt = text => text.replace(/\s+/g, ' ').trim().slice(0, 160)

// How a message is signed: { kind, name?, photo? }.
export function signature(user, identity) {
  const name = (identity.name ?? '').trim().slice(0, MAX.name)
  if (identity.mode === 'google' && user && !user.isAnonymous) {
    const photo = photoOf(user)
    return { kind: 'google', name: user.displayName, ...(photo ? { photo } : {}) }
  }
  return identity.mode === 'name' && name ? { kind: 'name', name } : { kind: 'anon' }
}

// Asks the site to send the push notification (pages/api/notify.ts). Never
// waited for: the message is already saved.
function announce(kind, id) {
  fetch('/api/notify', { method: 'POST', keepalive: true, body: JSON.stringify({ kind, id }) }).catch(() => {})
}

// ---------- comments ----------
export function watchComments(db, cb, onError) {
  return onValue(query(ref(db, PATHS.public), orderByChild('at'), limitToLast(MAX.comments)), snap => cb(toList(snap.val())), onError)
}

// Newest published comments of other people.
export function watchLatest(db, cb, onError) {
  return onValue(query(ref(db, PATHS.public), orderByChild('at'), limitToLast(5)), snap => cb(toList(snap.val()).filter(c => c.kind !== 'owner')), onError)
}

export function watchPending(db, cb, onError) {
  return onValue(ref(db, PATHS.pending), snap => cb(toList(snap.val()).sort((a, b) => b.at - a.at)), onError)
}

export function watchModeration(db, cb) {
  return onValue(ref(db, PATHS.moderation), snap => cb(snap.val() ?? 'guests'))
}

export const setModeration = (db, value) => update(ref(db), { [PATHS.moderation]: value })

// Resolves to { comment, pending }: only verified names are published at once,
// unless the owner chose another moderation level.
export async function postComment(db, user, { text, parent, sign }) {
  const id = newId(db)
  const data = { ...sign, text, at: serverTimestamp(), ...(parent ? { parent } : {}) }
  const level = (await get(ref(db, PATHS.moderation))).val() ?? 'guests'
  const pending = !(level === 'none' || (level === 'guests' && sign.kind === 'google'))
  await update(ref(db), {
    [`${pending ? PATHS.pending : PATHS.public}/${id}`]: data,
    [`${PATHS.authors}/${id}`]: user.uid,
    [`${PATHS.limits}/${user.uid}`]: serverTimestamp(),
  })
  announce('comment', id)
  return { comment: { ...data, id, at: Date.now() }, pending }
}

export function postAsOwner(db, { text, parent }) {
  return update(ref(db), { [`${PATHS.public}/${newId(db)}`]: { kind: 'owner', name: OWNER_NAME, text, at: serverTimestamp(), ...(parent ? { parent } : {}) } })
}

// `replies` only when the owner deletes: visitors can remove their own words,
// not the answers of others.
export function deleteComment(db, comment, { pending = false, replies = [] } = {}) {
  const changes = {}
  for (const id of [comment.id, ...replies.map(r => r.id)]) {
    changes[`${pending ? PATHS.pending : PATHS.public}/${id}`] = null
    if (comment.kind !== 'owner' || id !== comment.id) changes[`${PATHS.authors}/${id}`] = null
  }
  return update(ref(db), changes)
}

export function approveComment(db, { id, ...data }) {
  return update(ref(db), { [`${PATHS.public}/${id}`]: data, [`${PATHS.pending}/${id}`]: null })
}

export async function blockAuthor(db, comment) {
  const uid = (await get(ref(db, `${PATHS.authors}/${comment.id}`))).val()
  if (uid) await setBlocked(db, uid, true)
}

// 'pending' | 'public' | 'gone' for a comment sent from this browser.
export async function commentState(db, id) {
  const [pub, pend] = await Promise.all([
    get(ref(db, `${PATHS.public}/${id}`)),
    get(ref(db, `${PATHS.pending}/${id}`)).catch(() => null),
  ])
  return pub.exists() ? 'public' : pend?.exists() ? 'pending' : 'gone'
}

// ---------- private chat ----------
export function watchThread(db, uid, cb, onError) {
  return onValue(ref(db, `${PATHS.threads}/${uid}`), snap => cb(snap.val()), onError)
}

export const getThread = async (db, uid) => (await get(ref(db, `${PATHS.threads}/${uid}`))).val()

export function watchMessages(db, uid, cb, onError) {
  return onValue(query(ref(db, `${PATHS.messages}/${uid}`), orderByKey(), limitToLast(MAX.messages)), snap => cb(toList(snap.val()).sort((a, b) => a.at - b.at)), onError)
}

function sendChanges(db, uid, from, text) {
  const thread = `${PATHS.threads}/${uid}`
  return {
    [`${PATHS.messages}/${uid}/${newId(db)}`]: { from, text, at: serverTimestamp() },
    [`${thread}/last`]: serverTimestamp(),
    [`${thread}/lastText`]: excerpt(text),
    [`${thread}/lastFrom`]: from,
  }
}

export async function sendAsVisitor(db, user, text, sign) {
  const thread = `${PATHS.threads}/${user.uid}`
  const isNew = !(await getThread(db, user.uid))?.created
  await update(ref(db), {
    ...sendChanges(db, user.uid, 'visitor', text),
    [`${thread}/kind`]: sign.kind,
    [`${thread}/name`]: sign.name ?? null,
    [`${thread}/photo`]: sign.photo ?? null,
    [`${thread}/email`]: sign.kind === 'google' ? user.email : null,
    [`${thread}/sent`]: serverTimestamp(),
    [`${thread}/visitorSeen`]: serverTimestamp(),
    ...(isNew ? { [`${thread}/created`]: serverTimestamp() } : {}),
  })
  announce('chat', user.uid)
}

export function sendAsOwner(db, uid, text) {
  return update(ref(db), { ...sendChanges(db, uid, 'owner', text), [`${PATHS.threads}/${uid}/ownerSeen`]: serverTimestamp() })
}

export const markSeen = (db, uid, who) => update(ref(db), { [`${PATHS.threads}/${uid}/${who}Seen`]: serverTimestamp() })

export const deleteThread = (db, uid) => update(ref(db), { [`${PATHS.threads}/${uid}`]: null, [`${PATHS.messages}/${uid}`]: null })

export const setBlocked = (db, uid, on) => update(ref(db), { [`${PATHS.blocked}/${uid}`]: on ? serverTimestamp() : null })

export function watchBlocked(db, cb) {
  return onValue(ref(db, PATHS.blocked), snap => cb(new Set(Object.keys(snap.val() ?? {}))))
}

export function watchThreads(db, cb, onError) {
  return onValue(ref(db, PATHS.threads), snap => cb(toList(snap.val()).filter(th => th.last).sort((a, b) => b.last - a.last)), onError)
}

export const unreadByOwner = th => th.lastFrom === 'visitor' && th.last > (th.ownerSeen ?? 0)
export const unreadByVisitor = th => !!th && th.lastFrom === 'owner' && th.last > (th.visitorSeen ?? 0)
