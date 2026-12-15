import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
import sitemap from '@astrojs/sitemap'

export default defineConfig({
  site: 'https://juanma.cc',
  output: 'hybrid',
  integrations: [
    sitemap({
      filter: (page) => !/\/(design-test|space)(\/|$)/.test(page),
    }),
  ],
  // server.mjs wraps the handler to serve precompressed, cacheable static files.
  adapter: node({
    mode: 'middleware'
  }),
  redirects: {
    '/tools': '/projects#tools',
    '/games': '/projects#games',
    '/settings': '/accessibility',
    '/projects/fractal': '/projects/fanctal',
    '/projects/cantor-sets': '/projects/cantor-pairing',
    '/projects/chi-squared': '/projects/distribution-functions',
    '/projects/t-student': '/projects/distribution-functions',
    '/projects/normal-distribution': '/projects/distribution-functions',
    '/projects/autowifiunal': '/tools/autowifiunal',
  },
  vite: {
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'unsafe-none',
      },
    }, 
  },
})
