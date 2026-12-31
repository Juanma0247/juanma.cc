// The only storage of Keys: what this device remembers and the encrypted copy.
const STORE = 'keys'
const opened = new Promise((resolve, reject) => {
  const req = indexedDB.open('juanma-keys', 1)
  req.onupgradeneeded = () => req.result.createObjectStore(STORE)
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
const run = async (mode, fn) => {
  const store = (await opened).transaction(STORE, mode).objectStore(STORE)
  return new Promise((resolve, reject) => {
    const req = fn(store)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}
export const local = {
  get: key => run('readonly', s => s.get(key)),
  set: (key, value) => run('readwrite', s => s.put(value, key)),
  del: key => run('readwrite', s => s.delete(key)),
}
