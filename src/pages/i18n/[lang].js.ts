import type { APIRoute, GetStaticPaths } from 'astro'
import { en } from '../../data/i18n/en'
import { es } from '../../data/i18n/es'

// Site dictionaries as cacheable scripts (/i18n/es.js, /i18n/en.js). MainLayout
// links them with ?v=<content hash>, so the browser can keep them forever.
const DICTS = { en, es } as const

export const getStaticPaths: GetStaticPaths = () => [{ params: { lang: 'en' } }, { params: { lang: 'es' } }]

export const GET: APIRoute = ({ params }) => {
  const lang = params.lang as keyof typeof DICTS
  const body = `window.__i18nAdd(${JSON.stringify(lang)},${JSON.stringify(DICTS[lang])})\n`
  return new Response(body, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
}
