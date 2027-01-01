import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
import sitemap from '@astrojs/sitemap'

export default defineConfig({
  site: 'https://juanma.cc',
  // Keeps the space between inline elements on separate lines of a template.
  compressHTML: true,
  // Lets the check of the origin recognize the site behind the proxy. Browsers
  // that do not send Sec-Fetch-Site need it for the text/plain of /api/notify.
  security: {
    allowedDomains: [{ hostname: 'juanma.cc', protocol: 'https' }],
  },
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
    // Keeps the vendor prefixes these browsers still need.
    build: {
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    },
  },
})
