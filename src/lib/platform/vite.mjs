import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Vite settings shared by every native host (app/, desktop/) that imports the
// tools from web/src/lib. Adding a dependency to a shared module means adding
// it here and installing it in each host; the check below names what is missing.
const LIB = dirname(dirname(fileURLToPath(import.meta.url)))

export const SHARED_DEPS = [
  'firebase', 'yjs', 'lib0', 'y-indexeddb', 'y-codemirror.next', 'katex', 'markdown-it',
  '@codemirror/autocomplete', '@codemirror/commands', '@codemirror/lang-markdown', '@codemirror/lang-python', '@codemirror/language',
  '@codemirror/language-data', '@codemirror/search', '@codemirror/state', '@codemirror/view',
  '@lezer/highlight', '@lezer/markdown',
]

const DEDUPE = [
  ...SHARED_DEPS,
  '@firebase/app', '@firebase/auth', '@firebase/database', '@firebase/storage', '@firebase/util',
  '@firebase/component', '@firebase/logger', '@lezer/common',
]

export const ALIASES = {
  '@lib': LIB,
  '@notes': join(LIB, 'notes'),
  '@music': join(LIB, 'music'),
  '@movies': join(LIB, 'movies'),
  '@library': join(LIB, 'library'),
  '@websettings': join(LIB, 'websettings'),
  '@routine': join(LIB, 'routine'),
  '@content': join(LIB, 'content'),
  '@chat': join(LIB, 'chat'),
  '@shell': join(LIB, 'shell'),
}

export function sharedConfig(hostDir) {
  const missing = SHARED_DEPS.filter(dep => !existsSync(join(hostDir, 'node_modules', dep, 'package.json')))
  if (missing.length) {
    throw new Error(`Faltan dependencias de los módulos compartidos en ${hostDir}:\n  npm i ${missing.join(' ')}`)
  }
  return {
    resolve: { alias: ALIASES, dedupe: DEDUPE },
    server: { fs: { allow: [resolve(hostDir), LIB, join(dirname(LIB), 'data')] } },
  }
}
