import { fetchDetail, fetchItems, KINDS, listOf, toItems, topOf } from './config.js'
import { lang, t } from './i18n.js'
import { createSheet, creditHtml, esc, posterImg } from './view.js'

// The lists as visitors see them: they can look and open the synopsis and the
// trailer, nothing else. Starts with the data the page was built with.
const TABS = ['top', 'rec', 'seen', 'watch']

export function mountPublicMovies(root, initial) {
  let items = toItems(initial)
  let tab = ''
  let kind = 'all'
  const name = x => x[lang()] || x.es || x.en
  const sheet = createSheet(document.body, { detail: x => fetchDetail(x.id) })

  const card = (x, rank = 0) => `
    <div class="mv-card" data-id="${esc(x.id)}">
      <button class="mv-card__open" aria-label="${esc(t('details', { name: name(x) }))}">${posterImg(x, name(x))}${rank ? `<b class="mv-card__rank">${rank}</b>` : ''}</button>
      <span class="mv-card__name">${esc(name(x))}</span>
      <span class="mv-card__meta">${esc([x.y, t('kind_' + x.k)].filter(Boolean).join(' · '))}</span>
    </div>`
  const grid = cards => `<div class="mv-grid">${cards.join('')}</div>`

  const inTab = x => (x === 'top' ? items.filter(i => i.top) : listOf(items, x))

  function topHtml() {
    return KINDS.map(k => [k, topOf(items, k)]).filter(([, list]) => list.length)
      .map(([k, list]) => `<section class="mv-top"><h2>${esc(t(k === 'tv' ? 'topTv' : 'topMovie'))}</h2>${grid(list.map((x, i) => card(x, i + 1)))}</section>`).join('')
  }

  function render() {
    const tabs = TABS.filter(x => inTab(x).length)
    root.hidden = !tabs.length
    if (!tabs.length) return
    if (!tabs.includes(tab)) tab = tabs[0]
    const list = tab === 'top' ? [] : inTab(tab)
    const mixed = KINDS.every(k => list.some(x => x.k === k))
    const shown = list.filter(x => !mixed || kind === 'all' || x.k === kind)
    root.innerHTML = `
      <div class="mv-bar">
        <div class="mv-tabs" role="tablist">${tabs.map(x => `<button role="tab" data-tab="${x}" aria-selected="${x === tab}" class="${x === tab ? 'is-active' : ''}">${esc(t(x))}${x === 'top' ? '' : ` <b>${inTab(x).length}</b>`}</button>`).join('')}</div>
        ${mixed ? `<div class="mv-seg">${['all', ...KINDS].map(k => `<button data-kind="${k}" class="${k === kind ? 'is-active' : ''}">${esc(t(k))}</button>`).join('')}</div>` : ''}
      </div>
      ${tab === 'top' ? topHtml() : grid(shown.map(x => card(x)))}
      ${creditHtml()}`
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-tab], [data-kind]')
    if (b) {
      if (b.dataset.tab) tab = b.dataset.tab
      else kind = b.dataset.kind
      render()
      return
    }
    const id = e.target.closest('.mv-card__open')?.parentElement.dataset.id
    if (id) sheet.open(items.find(x => x.id === id))
  })
  window.addEventListener('langchanged', render)

  render()
  window.afterLoad(async () => {
    const fresh = await fetchItems()
    if (fresh === undefined || JSON.stringify(toItems(fresh)) === JSON.stringify(items)) return
    items = toItems(fresh)
    render()
  })
}
