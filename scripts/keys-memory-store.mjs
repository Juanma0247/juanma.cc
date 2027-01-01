// The database of the Vault in memory, for the tests and the full check: like
// the real one, it copies what it is given and an empty branch does not exist.
const copy = v => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)))

export class MemoryStore {
  tree = {}
  async get(path) { return copy(path.split('/').reduce((o, k) => o?.[k], this.tree)) }
  async update(path, fn) {
    const next = fn(await this.get(path))
    if (next === undefined) return false
    const keys = path.split('/')
    const last = keys.pop()
    if (next === null) { const o = keys.reduce((o, k) => o?.[k], this.tree); if (o) delete o[last]; return true }
    keys.reduce((o, k) => (o[k] ??= {}), this.tree)[last] = copy(next)
    return true
  }
}
