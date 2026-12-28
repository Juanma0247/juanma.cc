import { initConstruction } from './construction'

declare global {
  interface Window { i18nGet?: (key: string, fallback?: string) => string }
}

const t = (key: string, fallback: string) =>
  window.i18nGet ? window.i18nGet(`pd.brand.${key}`, fallback) : fallback

const FACTS = new Set([0, 1, 8, 10, 16, 31, 32, 42, 53, 64, 103, 128, 226, 247])

function initPower() {
  const range = document.getElementById('br-pow-range') as HTMLInputElement | null
  if (!range) return
  const xEl = document.getElementById('br-pow-x')!
  const val = document.getElementById('br-pow-val')!
  const fact = document.getElementById('br-pow-fact')!
  const stops = document.querySelectorAll<HTMLButtonElement>('#br-stops button')

  // The box keeps its height: the number shrinks until it fits inside it.
  const fit = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    let lo = 0.6 * rem
    let hi = 2.6 * rem
    const fits = (size: number) => {
      val.style.fontSize = `${size}px`
      return val.scrollHeight <= val.clientHeight && val.scrollWidth <= val.clientWidth
    }
    if (fits(hi)) return
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2
      if (fits(mid)) lo = mid
      else hi = mid
    }
    fits(lo)
  }

  const render = () => {
    const x = Number(range.value)
    xEl.textContent = String(x)
    val.textContent = (2n ** BigInt(x)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
    fit()
    const key = `concept.${FACTS.has(x) ? `f${x}` : 'fDefault'}`
    if (fact.dataset.i18n !== `pd.brand.${key}`) {
      fact.dataset.i18n = `pd.brand.${key}`
      fact.innerHTML = t(key, '')
    }
    stops.forEach(b => b.classList.toggle('is-active', Number(b.dataset.x) === x))
    range.style.setProperty('--p', `${(x / Number(range.max)) * 100}%`)
  }
  range.addEventListener('input', render)
  stops.forEach(b => b.addEventListener('click', () => {
    range.value = b.dataset.x!
    render()
  }))
  let width = 0
  new ResizeObserver(() => {
    if (val.clientWidth === width) return
    width = val.clientWidth
    fit()
  }).observe(val)
  document.fonts?.ready.then(fit)
  render()
}

function initDownloads() {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('#br-tabs [role="tab"]')]
  const select = (tab: HTMLButtonElement) => tabs.forEach(b => {
    const on = b === tab
    b.setAttribute('aria-selected', String(on))
    b.tabIndex = on ? 0 : -1
    document.getElementById(b.getAttribute('aria-controls')!)!.hidden = !on
  })
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab))
    tab.addEventListener('keydown', e => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!step) return
      e.preventDefault()
      const next = tabs[(i + step + tabs.length) % tabs.length]
      select(next)
      next.focus()
    })
  })
}

function initCopy() {
  const toast = document.getElementById('br-toast')
  let timer: ReturnType<typeof setTimeout> | undefined
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy ?? '')
      } catch {
        return
      }
      btn.classList.add('is-copied')
      setTimeout(() => btn.classList.remove('is-copied'), 1200)
      if (!toast) return
      toast.classList.add('is-on')
      clearTimeout(timer)
      timer = setTimeout(() => toast.classList.remove('is-on'), 1600)
    })
  })
}

function initTester() {
  const text = document.getElementById('br-tester') as HTMLElement | null
  if (!text) return
  const w = document.getElementById('br-w') as HTMLInputElement
  const s = document.getElementById('br-s') as HTMLInputElement
  const wOut = document.getElementById('br-w-out')!
  const sOut = document.getElementById('br-s-out')!
  const apply = () => {
    text.style.fontWeight = w.value
    text.style.fontSize = `${Number(s.value) / 16}rem`
    wOut.textContent = w.value
    sOut.textContent = s.value
  }
  w.addEventListener('input', apply)
  s.addEventListener('input', apply)
  apply()
}

function initAlign() {
  const toggle = document.getElementById('br-align-toggle') as HTMLInputElement | null
  const stage = document.getElementById('br-logo-stage')
  if (!toggle || !stage) return
  toggle.addEventListener('change', () => stage.classList.toggle('is-guides', toggle.checked))
}

function initToc() {
  const links = new Map<string, HTMLElement>()
  document.querySelectorAll<HTMLElement>('[data-toc]').forEach(a => links.set(a.dataset.toc!, a))
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return
      links.forEach(a => a.classList.remove('is-active'))
      links.get(e.target.id)?.classList.add('is-active')
    })
  }, { rootMargin: '-40% 0px -55% 0px' })
  links.forEach((_, id) => {
    const sec = document.getElementById(id)
    if (sec) io.observe(sec)
  })
}

export function initBrandPage() {
  initConstruction()
  initPower()
  initCopy()
  initTester()
  initAlign()
  initToc()
  initDownloads()
}
