import { HOBBIES_BASE } from '../../data/about/hobbies'
import { fetchNow } from '../../lib/hobbies/now.js'
import { mediaHtml, nowHtml, photosHtml } from '../../lib/hobbies/view.js'

// The page is built with the data of that moment; this brings today's, so a new
// film, rating or photo shows up without a deploy.
function paint(el: Element | null, html: string) {
  if (!el || !html) return
  const box = document.createElement('template')
  box.innerHTML = html
  if (box.innerHTML === el.innerHTML) return
  el.replaceChildren(box.content)
}

;(window as any).afterLoad(async () => {
  const now: any = await fetchNow()
  paint(document.querySelector('[data-hb-now]'), nowHtml(now, HOBBIES_BASE))
  document.querySelectorAll<HTMLElement>('[data-hb-media]').forEach(el => {
    const html = mediaHtml(el.dataset.hbMedia!, now)
    paint(el, html)
    if (html) el.closest<HTMLElement>('[data-hobby]')!.hidden = false
  })
  if (now.photos) paint(document.querySelector('[data-hb-photos]'), photosHtml(now.photos))
})
