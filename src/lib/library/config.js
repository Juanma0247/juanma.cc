export { ALLOWED_EMAILS, FIREBASE_CONFIG, isAllowed } from '../notes/config.js'

export const SITE = 'https://juanma.cc'

// Each file lives at library/files/<id> and is served at juanma.cc/<id>.py.
// The main library also answers at the short aliases below; '' is juanma.cc/.py.
export const MAIN_ID = 'juanma'
export const ALIASES = { '': MAIN_ID, j: MAIN_ID, jm: MAIN_ID }
export const CANONICAL = { [MAIN_ID]: '.py' }

export const PATHS = {
  files: 'library/files',
  history: 'library/history',
}

export const HISTORY_KEEP = 30
export const MAX_SIZE = 1_500_000

export const ID_RE = /^[a-z0-9_-]{1,40}$/

export const fileUrl = id => `${SITE}/${CANONICAL[id] ?? `${id}.py`}`

export const installLine = id => `exec(__import__('requests').get('${fileUrl(id)}').text)`

export function resolveId(name) {
  const key = String(name ?? '').toLowerCase()
  if (key in ALIASES) return ALIASES[key]
  return ID_RE.test(key) ? key : null
}

export function toId(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/\.py$/, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
}
