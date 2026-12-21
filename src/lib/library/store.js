import { ref, onValue, get, push, update } from 'firebase/database'
import { PATHS, HISTORY_KEEP } from './config.js'

// Files live at library/files/<id> ({ content, updated, size }); every save
// keeps the replaced content at library/history/<id>/<pushId>.
export class LibraryStore {
  constructor(db) {
    this.db = db
    this.files = {}
    this.fresh = false
  }

  watch(cb) {
    return onValue(ref(this.db, PATHS.files), snap => {
      this.files = snap.val() || {}
      this.fresh = true
      cb(this.files)
    }, err => cb(this.files, err))
  }

  async save(id, content) {
    const prev = this.files[id]
    const now = Date.now()
    const updates = { [`${PATHS.files}/${id}`]: { content, updated: now, size: content.length } }
    if (prev?.content && prev.content !== content) {
      const key = push(ref(this.db, `${PATHS.history}/${id}`)).key
      updates[`${PATHS.history}/${id}/${key}`] = { content: prev.content, updated: prev.updated || now }
    }
    await update(ref(this.db), updates)
    this.trim(id).catch(() => {})
    return now
  }

  async trim(id) {
    const snap = await get(ref(this.db, `${PATHS.history}/${id}`))
    const keys = Object.keys(snap.val() || {}).sort()
    if (keys.length <= HISTORY_KEEP) return
    const updates = {}
    for (const key of keys.slice(0, keys.length - HISTORY_KEEP)) updates[`${PATHS.history}/${id}/${key}`] = null
    await update(ref(this.db), updates)
  }

  async history(id) {
    const snap = await get(ref(this.db, `${PATHS.history}/${id}`))
    return Object.entries(snap.val() || {})
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => (a.key < b.key ? 1 : -1))
  }

  async remove(id) {
    await update(ref(this.db), { [`${PATHS.files}/${id}`]: null, [`${PATHS.history}/${id}`]: null })
  }
}
