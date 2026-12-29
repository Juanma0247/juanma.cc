import { photoSrc, photoSrcset } from '../content/photos.js'
import { poster } from '../movies/config.js'
import { dayLabel } from './now.js'

// Pieces of /about/hobbies that change by themselves. The page is built with
// them and scripts/about/hobbies.ts paints them again with today's data.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const bi = (en, es) => `<span data-lang="en">${esc(en)}</span><span data-lang="es">${esc(es)}</span>`
const img = (src, attrs = '') => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" ${attrs} onerror="this.remove()">`
const coverAt = (url, px) => String(url ?? '').replace(/\/\d+x\d+bb\.(\w+)$/, `/${px}x${px}bb.$1`).replace(/\/\d+x\d+-/, `/${px}x${px}-`)

export const byDate = photos => Object.entries(photos ?? {}).map(([id, p]) => ({ id, ...p })).filter(p => p.t).sort((a, b) => b.t - a.t)

export function nowHtml(now, base) {
  const item = (href, picture, label, value, note) => `
    <a class="hb-now__item" href="${esc(href)}">
      <span class="hb-now__pic">${picture}</span>
      <span class="hb-now__text"><small>${label}</small><b>${value}</b>${note ? `<i>${note}</i>` : ''}</span>
    </a>`
  const { outing, film, song } = now
  return [
    outing && item(`${base}/hiking`, img(photoSrc(outing.photo, 's')), bi('Last outing', 'Última salida'), bi(dayLabel(outing.at, 'en'), dayLabel(outing.at, 'es'))),
    film && item(`${base}/movies`, img(poster(film, 185)), bi('Last thing I watched', 'Lo último que vi'), bi(film.en, film.es), esc(film.y)),
    song && item(`${base}/music`, img(coverAt(song.c, 160)), bi('My best rated song', 'Mi canción mejor calificada'), esc(song.t), esc(song.a.join(', '))),
  ].filter(Boolean).join('')
}

// Pictures of the cards that come from live data; the rest are in the page.
export function mediaHtml(id, now) {
  if (id === 'hiking') {
    const p = byDate(now.photos).find(x => x.w > x.h)
    return p ? img(photoSrc(p, 'm'), `srcset="${esc(photoSrcset(p))}" sizes="(max-width: 40rem) 92vw, 30rem"`) : ''
  }
  if (id === 'movies') return (now.films ?? []).slice(0, 4).map(f => img(poster(f, 342))).join('')
  if (id === 'music') return (now.song?.art ?? []).slice(0, 4).map(c => img(coverAt(c, 300))).join('')
  return ''
}

export const photosHtml = (photos, max = 14) => byDate(photos).slice(0, max).map(p => `
  <figure style="--r:${(p.w / p.h).toFixed(3)}">${img(photoSrc(p, 's'), `srcset="${esc(photoSrcset(p))}" sizes="(max-width: 40rem) 60vw, 24rem" width="${p.w}" height="${p.h}"`)}</figure>`).join('')
