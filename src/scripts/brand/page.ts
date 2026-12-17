import { initConstruction } from './construction'

declare global {
  interface Window { i18nGet?: (key: string, fallback?: string) => string }
}

const t = (key: string, fallback: string) =>
  window.i18nGet ? window.i18nGet(`pd.brand.${key}`, fallback) : fallback

const FACTS: Record<number, string> = { 0: 'f0', 1: 'f1', 8: 'f8', 10: 'f10', 16: 'f16', 31: 'f31', 32: 'f32', 42: 'f42', 53: 'f53', 64: 'f64' }

function initPower() {
  const range = document.getElementById('br-pow-range') as HTMLInputElement | null
  if (!range) return
  const xEl = document.getElementById('br-pow-x')!
  const val = document.getElementById('br-pow-val')!
  const digits = document.getElementById('br-pow-digits')!
  const bin = document.getElementById('br-pow-bin')!
  const fact = document.getElementById('br-pow-fact')!
  const render = () => {
    const x = Number(range.value)
    const n = (2n ** BigInt(x)).toString()
    xEl.textContent = String(x)
    val.textContent = n.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
    digits.textContent = String(n.length)
    bin.textContent = '1' + '0'.repeat(x)
    const key = `concept.${FACTS[x] ?? 'fDefault'}`
    fact.innerHTML = `<span data-i18n="pd.brand.${key}">${t(key, '')}</span>`
    range.style.setProperty('--p', `${(x / Number(range.max)) * 100}%`)
  }
  range.addEventListener('input', render)
  window.addEventListener('langchanged', render)
  render()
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
}
