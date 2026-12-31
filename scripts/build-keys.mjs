import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

// Builds Keys into a folder: keys/dist for its site, dist/keys for each app.
const WEB = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
// `--e2e` makes the copy that desktop/scripts/keys-e2e.mjs uses.
if (process.argv.includes('--e2e')) process.env.KEYS_E2E = '1'
const outDir = path.resolve(process.argv.slice(2).find(a => !a.startsWith('--')) ?? path.join(WEB, 'keys', 'dist'))
await build({ configFile: path.join(WEB, 'keys', 'vite.config.js'), build: { outDir }, logLevel: 'warn' })
console.log(`[keys] ${outDir}`)
