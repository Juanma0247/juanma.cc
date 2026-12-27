import { currentLang } from '../notes/i18n.js'
import { icon } from './icons.js'
import { t } from './i18n.js'

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function avatar({ kind, name, photo }) {
  if (kind === 'owner') return '<span class="ch-avatar is-owner"><img src="https://juanma.cc/brand/favicon/apple-touch-icon.png" alt=""></span>'
  if (photo) return `<span class="ch-avatar"><img src="${esc(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`
  if (name) return `<span class="ch-avatar" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`
  return `<span class="ch-avatar is-anon">${icon('mask')}</span>`
}

export function author(c) {
  const badge = c.kind === 'owner' ? `<span class="ch-badge">${esc(t('owner'))}</span>`
    : c.kind === 'google' ? `<span class="ch-verified" title="${esc(t('verified'))}" role="img" aria-label="${esc(t('verified'))}">${icon('check')}</span>` : ''
  return `<b class="ch-name">${esc(c.name || t('anonName'))}</b>${badge}`
}

const STEPS = [[60, 'second', 1], [3600, 'minute', 60], [86400, 'hour', 3600], [604800, 'day', 86400]]

export function when(at) {
  const secs = Math.max(0, (Date.now() - at) / 1000)
  const step = STEPS.find(([limit]) => secs < limit)
  const lang = currentLang()
  const text = step
    ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-Math.floor(secs / step[2]) || 0, step[1])
    : new Date(at).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  return `<time datetime="${new Date(at).toISOString()}" title="${esc(new Date(at).toLocaleString(lang))}">${esc(text)}</time>`
}

export const clock = at => new Date(at).toLocaleTimeString(currentLang(), { hour: 'numeric', minute: '2-digit' })
export const day = at => new Date(at).toLocaleDateString(currentLang(), { weekday: 'long', day: 'numeric', month: 'long' })

// Roots newest first, each with its replies oldest first. Replies whose root
// was deleted keep a placeholder in its place.
export function toTree(list) {
  const roots = new Map(list.filter(c => !c.parent).map(c => [c.id, { ...c, replies: [] }]))
  for (const c of [...list].sort((a, b) => a.at - b.at)) {
    if (!c.parent) continue
    if (!roots.has(c.parent)) roots.set(c.parent, { id: c.parent, gone: true, at: c.at, replies: [] })
    roots.get(c.parent).replies.push(c)
  }
  return [...roots.values()].sort((a, b) => b.at - a.at)
}
