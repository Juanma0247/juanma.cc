import { KeysError } from '../src/lib/keys/crypto.js'
import { createVaultApi } from './vault-api.js'

// Only for desktop/scripts/keys-e2e.mjs and keys-vault-e2e.mjs: same contract as remote.js and same
// rules as the database, over localStorage. Never part of a published build.
const KEY = 'e2e-cloud'
const read = () => JSON.parse(localStorage.getItem(KEY) ?? 'null')
let user = null
const watchers = new Set()
const users = new Set()

export const session = {
  online: () => true,
  signed: () => !!user,
  watch: cb => { users.add(cb); cb(user) },
  signIn: async () => { user = { uid: 'e2e' }; users.forEach(cb => cb(user)) },
  signOut: async () => { user = null; users.forEach(cb => cb(user)) },
  onConnection: cb => cb(true),
}
export const remote = {
  online: () => true,
  watch: cb => { watchers.add(cb); cb(read()); return () => watchers.delete(cb) },
  async save(updates) {
    const data = read() ?? { items: {} }
    if (updates.record.gen !== (data.record?.gen ?? 0) + 1) throw new KeysError('conflict')
    for (const [path, value] of Object.entries(updates)) {
      if (path === 'record') data.record = value
      else if (value === null) delete data.items[path.slice(6)]
      else data.items[path.slice(6)] = value
    }
    localStorage.setItem(KEY, JSON.stringify(data))
    watchers.forEach(cb => cb(read()))
  },
}
export const vaultApi = createVaultApi(async () => (user ? 'e2e' : null))
// Signing in for real would leave for Google.
window.e2eSignIn = session.signIn
