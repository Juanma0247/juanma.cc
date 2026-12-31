import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const here = path => fileURLToPath(new URL(path, import.meta.url))

// One build for the three platforms: the site keys.juanma.cc, the isolated
// window of the Windows app and the isolated screen of the Android app.
//   node scripts/build-keys.mjs [folder]
export default defineConfig({
  root: here('.'),
  base: './',
  // No syntax colors for code blocks: a hundred grammars that Keys does not need.
  resolve: {
    alias: [
      { find: '@codemirror/language-data', replacement: here('./no-languages.js') },
      // The full check runs the real page against a server that lives in memory.
      ...(process.env.KEYS_E2E ? [{ find: /^\.\/remote\.js$/, replacement: here('./e2e-remote.js') }] : []),
    ],
  },
  build: { target: 'chrome122', emptyOutDir: true, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 1500 },
})
