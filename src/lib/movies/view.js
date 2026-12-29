import { icon } from '../notes/icons.js'
import { poster, posterSet, tmdbUrl } from './config.js'
import { lang, t } from './i18n.js'

// Pieces the Space tool and the public page share: the poster and the sheet
// with the synopsis and the trailer.
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
export const FILM = '<svg class="nt-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M8 5v14M16 5v14M3.5 9.7H8M3.5 14.3H8M16 9.7h4.5M16 14.3h4.5"/></svg>'

// TMDB asks for its logo and this notice wherever its data is shown.
const TMDB_LOGO = '<svg class="mv-tmdb" role="img" viewBox="0 0 185.04 133.4"><defs><linearGradient id="mv-tmdb" y1="66.7" x2="185.04" y2="66.7" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#90cea1"/><stop offset="0.56" stop-color="#3cbec9"/><stop offset="1" stop-color="#00b3e5"/></linearGradient></defs><title>TMDB</title><path fill="url(#mv-tmdb)" d="M51.06,66.7h0A17.67,17.67,0,0,1,68.73,49h-.1A17.67,17.67,0,0,1,86.3,66.7h0A17.67,17.67,0,0,1,68.63,84.37h.1A17.67,17.67,0,0,1,51.06,66.7Zm82.67-31.33h32.9A17.67,17.67,0,0,0,184.3,17.7h0A17.67,17.67,0,0,0,166.63,0h-32.9A17.67,17.67,0,0,0,116.06,17.7h0A17.67,17.67,0,0,0,133.73,35.37Zm-113,98h63.9A17.67,17.67,0,0,0,102.3,115.7h0A17.67,17.67,0,0,0,84.63,98H20.73A17.67,17.67,0,0,0,3.06,115.7h0A17.67,17.67,0,0,0,20.73,133.37Zm83.92-49h6.25L125.5,49h-8.35l-8.9,23.2h-.1L99.4,49H90.5Zm32.45,0h7.8V49h-7.8Zm22.2,0h24.95V77.2H167.1V70h15.35V62.8H167.1V56.2h16.25V49h-24ZM10.1,35.4h7.8V6.9H28V0H0V6.9H10.1ZM39,35.4h7.8V20.1H61.9V35.4h7.8V0H61.9V13.2H46.75V0H39Zm41.25,0h25V28.2H88V21h15.35V13.8H88V7.2h16.25V0h-24Zm-79,49H9V57.25h.1l9,27.15H24l9.3-27.15h.1V84.4h7.8V49H29.45l-8.2,23.1h-.1L13,49H1.2Zm112.09,49H126a24.59,24.59,0,0,0,7.56-1.15,19.52,19.52,0,0,0,6.35-3.37,16.37,16.37,0,0,0,4.37-5.5A16.91,16.91,0,0,0,146,115.8a18.5,18.5,0,0,0-1.68-8.25,15.1,15.1,0,0,0-4.52-5.53A18.55,18.55,0,0,0,133.07,99,33.54,33.54,0,0,0,125,98H113.29Zm7.81-28.2h4.6a17.43,17.43,0,0,1,4.67.62,11.68,11.68,0,0,1,3.88,1.88,9,9,0,0,1,2.62,3.18,9.87,9.87,0,0,1,1,4.52,11.92,11.92,0,0,1-1,5.08,8.69,8.69,0,0,1-2.67,3.34,10.87,10.87,0,0,1-4,1.83,21.57,21.57,0,0,1-5,.55H121.1Zm36.14,28.2h14.5a23.11,23.11,0,0,0,4.73-.5,13.38,13.38,0,0,0,4.27-1.65,9.42,9.42,0,0,0,3.1-3,8.52,8.52,0,0,0,1.2-4.68,9.16,9.16,0,0,0-.55-3.2,7.79,7.79,0,0,0-1.57-2.62,8.38,8.38,0,0,0-2.45-1.85,10,10,0,0,0-3.18-1v-.1a9.28,9.28,0,0,0,4.43-2.82,7.42,7.42,0,0,0,1.67-5,8.34,8.34,0,0,0-1.15-4.65,7.88,7.88,0,0,0-3-2.73,12.9,12.9,0,0,0-4.17-1.3,34.42,34.42,0,0,0-4.63-.32h-13.2Zm7.8-28.8h5.3a10.79,10.79,0,0,1,1.85.17,5.77,5.77,0,0,1,1.7.58,3.33,3.33,0,0,1,1.23,1.13,3.22,3.22,0,0,1,.47,1.82,3.63,3.63,0,0,1-.42,1.8,3.34,3.34,0,0,1-1.13,1.2,4.78,4.78,0,0,1-1.57.65,8.16,8.16,0,0,1-1.78.2H165Zm0,14.15h5.9a15.12,15.12,0,0,1,2.05.15,7.83,7.83,0,0,1,2,.55,4,4,0,0,1,1.58,1.17,3.13,3.13,0,0,1,.62,2,3.71,3.71,0,0,1-.47,1.95,4,4,0,0,1-1.23,1.3,4.78,4.78,0,0,1-1.67.7,8.91,8.91,0,0,1-1.83.2h-7Z"/></svg>'
export const creditHtml = () => `<p class="mv-credit"><a href="https://www.themoviedb.org" target="_blank" rel="noopener">${TMDB_LOGO}</a><span>${esc(t('credit'))}</span></p>`

export const posterImg = (x, name, sizes = '(max-width: 40rem) 30vw, 160px') => x.p
  ? `<img src="${esc(poster(x))}" srcset="${esc(posterSet(x))}" sizes="${sizes}" width="342" height="513" alt="" loading="lazy" decoding="async" draggable="false">`
  : `<span class="mv-noposter">${esc(name)}</span>`

// `detail(x)` resolves to { es, en, ves, ven }. The trailer (YouTube, without
// cookies until it plays) only loads when asked for.
export function createSheet(root, { detail, actions = null, onAction = null }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'mv-sheet'
  root.append(dialog)
  let current = null
  let info = null
  let run = 0

  const name = x => x[lang()] || x.es || x.en

  function trailerOf() {
    const own = lang() === 'es' ? info.ves : info.ven
    const other = lang() === 'es' ? info.ven : info.ves
    if (own) return { key: own, label: t('trailer') }
    return other ? { key: other, label: t(lang() === 'es' ? 'trailerEn' : 'trailerEs') } : null
  }

  function bodyHtml() {
    if (info === null) return `<p class="mv-sheet__text">${esc(t('loading'))}</p>`
    if (info === false) return `<p class="mv-sheet__text">${esc(t('loadError'))}</p>`
    const tr = trailerOf()
    return `<p class="mv-sheet__text">${esc(info[lang()] || t('noSynopsis'))}</p>
      ${tr ? `<button class="nt-btn mv-sheet__play" data-trailer="${esc(tr.key)}"><svg class="nt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor"/></svg><span>${esc(tr.label)}</span></button>` : ''}`
  }

  function paint() {
    const x = current
    dialog.innerHTML = `
      <button class="nt-icon mv-sheet__close" data-close aria-label="${esc(t('close'))}">${icon('x')}</button>
      <div class="mv-sheet__video" data-video hidden></div>
      <div class="mv-sheet__main">
        <div class="mv-sheet__poster">${posterImg(x, name(x), '160px')}</div>
        <div class="mv-sheet__info">
          <h2>${esc(name(x))}</h2>
          <p class="mv-sheet__meta">${esc([x.y, t('kind_' + x.k)].filter(Boolean).join(' · '))}</p>
          <div data-body>${bodyHtml()}</div>
        </div>
      </div>
      <div data-actions>${actions?.(x) ?? ''}</div>
      <p class="mv-sheet__source"><a href="${tmdbUrl(x.id)}" target="_blank" rel="noopener">${esc(t('tmdb'))}</a></p>`
  }

  async function open(x) {
    current = x
    info = null
    const mine = ++run
    paint()
    dialog.setAttribute('aria-label', name(x))
    if (!dialog.open) dialog.showModal()
    let found
    try { found = await detail(x) } catch {}
    if (mine !== run || !dialog.open) return
    info = found ?? false
    dialog.querySelector('[data-body]').innerHTML = bodyHtml()
  }

  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('[data-close]')) { dialog.close(); return }
    const play = e.target.closest('[data-trailer]')
    if (play) {
      const box = dialog.querySelector('[data-video]')
      box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(play.dataset.trailer)}?autoplay=1&rel=0" title="${esc(name(current))}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      box.hidden = false
      play.remove()
      dialog.scrollTop = 0
      return
    }
    onAction?.(e, current)
  })
  dialog.addEventListener('close', () => { run++; current = null; dialog.innerHTML = '' })

  return {
    el: dialog,
    open,
    close: () => dialog.close(),
    isOpen: () => dialog.open,
    refresh() {
      const box = current && dialog.querySelector('[data-actions]')
      if (box) box.innerHTML = actions?.(current) ?? ''
    },
  }
}
