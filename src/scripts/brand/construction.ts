import geo from '../../data/brand/construction.json'

type Pt = [number, number]
interface Guide {
  t: 'line' | 'poly' | 'circle'
  role: string
  a?: Pt
  b?: Pt
  pts?: Pt[]
  closed?: boolean
  c?: Pt
  r?: number
  w?: number
  dash?: boolean
  faint?: boolean
}
interface Point { p: Pt; label: string; role: string; k?: string }
interface Step { key: string; guides: Guide[]; points: Point[]; show?: string[]; focus?: Pt }

const NS = 'http://www.w3.org/2000/svg'
const STEPS = geo.steps as Step[]
const LAST = STEPS.length - 1
const VIEW = geo.view
const STEP_MS = [2600, 2800, 3600, 3600, 5200, 3400, 4200, 3000]
const FOCUS_SIZE = 380
const SNAP_PX = 14

const t = (key: string, fallback: string) =>
  window.i18nGet ? window.i18nGet(`pd.brand.build.${key}`, fallback) : fallback

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const node = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

const fmt = (v: number) => String(Math.round(v * 100) / 100)

export function initConstruction() {
  const root = document.getElementById('br-build')
  const svg = document.getElementById('br-canvas') as SVGSVGElement | null
  if (!root || !svg) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const guidesG = document.getElementById('br-guides')!
  const pointsG = document.getElementById('br-points')!
  const outlineG = document.getElementById('br-outline')!
  const cross = document.getElementById('br-cross')!
  const crossH = cross.querySelector('.br-cross-h')!
  const crossV = cross.querySelector('.br-cross-v')!
  const crossDot = cross.querySelector('circle')!
  const tag = cross.querySelector('.br-cross-tag') as SVGGElement
  const tagRect = tag.querySelector('rect')!
  const tagText = tag.querySelector('text')!
  const pieces = new Map<string, SVGPathElement>()
  svg.querySelectorAll<SVGPathElement>('[data-piece]').forEach(p => pieces.set(p.dataset.piece!, p))
  const playBtn = document.getElementById('br-play')!
  const prevBtn = document.getElementById('br-prev')!
  const nextBtn = document.getElementById('br-next')!
  const scrub = document.getElementById('br-scrub') as HTMLInputElement
  const stepNum = document.getElementById('br-step-num')!
  const dots = [...root.querySelectorAll<HTMLButtonElement>('[data-step]')]
  const texts = [...root.querySelectorAll<HTMLElement>('[data-step-text]')]
  const toggles = new Map<string, HTMLInputElement>()
  root.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach(i => toggles.set(i.dataset.toggle!, i))

  for (const seg of geo.outline) {
    outlineG.appendChild(el('path', { d: seg.d, class: seg.t === 'L' ? 'seg-line' : 'seg-arc' }))
  }

  let step = LAST
  let playing = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let box = [VIEW.x, VIEW.y, VIEW.w, VIEW.h]
  let tween = 0
  let markers: SVGCircleElement[] = []

  // Units per CSS pixel: strokes, labels and markers keep a constant on-screen size.
  function updateScale() {
    const u = box[2] / (svg!.clientWidth || 1)
    svg!.style.setProperty('--u', String(u))
    const r = 4.5 * u
    for (const m of markers) m.setAttribute('r', fmt(r))
    crossDot.setAttribute('r', fmt(5 * u))
    return u
  }

  function setBox(b: number[]) {
    box = b
    svg!.setAttribute('viewBox', b.map(fmt).join(' '))
    updateScale()
  }

  function zoomTo(target: number[]) {
    cancelAnimationFrame(tween)
    if (reduced) { setBox(target); return }
    const from = box.slice()
    const start = performance.now()
    const dur = 900
    const frame = (now: number) => {
      const k = Math.min(1, (now - start) / dur)
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
      setBox(from.map((v, i) => v + (target[i] - v) * e))
      if (k < 1) tween = requestAnimationFrame(frame)
    }
    tween = requestAnimationFrame(frame)
  }

  function guideNode(g: Guide) {
    let node: SVGElement
    if (g.t === 'line') node = el('line', { x1: g.a![0], y1: g.a![1], x2: g.b![0], y2: g.b![1] })
    else if (g.t === 'circle') node = el('circle', { cx: g.c![0], cy: g.c![1], r: g.r! })
    else node = el(g.closed ? 'polygon' : 'polyline', { points: g.pts!.map(p => p.join(',')).join(' ') })
    node.setAttribute('class', `g r-${g.role}${g.dash ? ' is-dash' : ''}${g.faint ? ' is-faint' : ''}`)
    node.style.setProperty('--w', String(g.w ?? 2))
    if (!g.dash) node.setAttribute('pathLength', '1')
    return node
  }

  function labelText(p: Point) {
    return p.k ? `${t(p.k, p.k)} ${p.label}` : p.label
  }

  function renderPoints(s: Step, delay: number) {
    pointsG.replaceChildren()
    markers = []
    s.points.forEach((p, i) => {
      const g = el('g', { class: `pt r-${p.role}` })
      g.style.setProperty('--d', `${delay + i * 60}ms`)
      const m = el('circle', { cx: p.p[0], cy: p.p[1], r: 6 })
      markers.push(m)
      const lab = el('text', { x: p.p[0], y: p.p[1], class: 'pt-label' })
      lab.textContent = labelText(p)
      g.append(m, lab)
      pointsG.appendChild(g)
    })
    updateScale()
  }

  function render(animate: boolean) {
    const s = STEPS[step]
    root!.dataset.step = s.key
    guidesG.replaceChildren()
    const anim = animate && !reduced
    svg!.classList.toggle('is-anim', anim)
    s.guides.forEach((g, i) => {
      const node = guideNode(g)
      node.style.setProperty('--d', `${i * (s.guides.length > 10 ? 90 : 220)}ms`)
      guidesG.appendChild(node)
    })
    const drawTime = anim ? Math.min(2600, s.guides.length * (s.guides.length > 10 ? 90 : 220) + 700) : 0
    renderPoints(s, drawTime)
    const show = new Set(s.show ?? [])
    pieces.forEach((p, k) => {
      const on = show.has(k)
      p.style.setProperty('--d', `${on ? drawTime * 0.6 : 0}ms`)
      p.classList.toggle('is-on', on)
    })
    const f = s.focus
    zoomTo(f ? [f[0] - FOCUS_SIZE / 2, f[1] - FOCUS_SIZE / 2, FOCUS_SIZE, FOCUS_SIZE] : [VIEW.x, VIEW.y, VIEW.w, VIEW.h])
    scrub.value = String(step)
    scrub.style.setProperty('--p', `${(step / LAST) * 100}%`)
    stepNum.textContent = String(step + 1)
    dots.forEach((d, i) => {
      d.classList.toggle('is-done', i < step)
      if (i === step) d.setAttribute('aria-current', 'step')
      else d.removeAttribute('aria-current')
    })
    texts.forEach((x, i) => x.classList.toggle('is-on', i === step))
    prevBtn.toggleAttribute('disabled', step === 0)
    nextBtn.toggleAttribute('disabled', step === LAST)
    syncPlay()
  }

  function syncPlay() {
    const state = playing ? 'pause' : step === LAST ? 'replay' : 'play'
    playBtn.dataset.state = state
    const label = state === 'pause' ? t('pause', 'Pause') : state === 'replay' ? t('replay', 'Start over') : t('play', 'Play')
    playBtn.setAttribute('aria-label', label)
    playBtn.setAttribute('title', label)
  }

  function go(i: number, animate = true) {
    step = Math.max(0, Math.min(LAST, i))
    if (step !== LAST && toggles.get('outline')?.checked) setOutline(false)
    render(animate)
  }

  function schedule() {
    clearTimeout(timer)
    if (!playing) return
    timer = setTimeout(() => {
      if (step >= LAST) { stop(); return }
      go(step + 1)
      if (step >= LAST) stop()
      else schedule()
    }, STEP_MS[step] ?? 3000)
  }

  function play() {
    if (step >= LAST) go(0)
    playing = true
    syncPlay()
    schedule()
  }

  function stop() {
    playing = false
    clearTimeout(timer)
    syncPlay()
  }

  function setOutline(on: boolean) {
    const box = toggles.get('outline')
    if (box) box.checked = on
    svg!.classList.toggle('is-outline', on)
    root!.classList.toggle('is-outline', on)
  }

  playBtn.addEventListener('click', () => (playing ? stop() : play()))
  prevBtn.addEventListener('click', () => { stop(); go(step - 1) })
  nextBtn.addEventListener('click', () => { stop(); go(step + 1) })
  scrub.addEventListener('input', () => { stop(); go(Number(scrub.value)) })
  dots.forEach(d => d.addEventListener('click', () => { stop(); go(Number(d.dataset.step)) }))
  root.addEventListener('keydown', e => {
    if ((e.target as HTMLElement).matches('input[type="range"]')) return
    if (e.key === 'ArrowRight') { stop(); go(step + 1) }
    else if (e.key === 'ArrowLeft') { stop(); go(step - 1) }
  })

  toggles.forEach((input, key) => {
    input.addEventListener('change', () => {
      if (key === 'outline') {
        stop()
        if (input.checked && step !== LAST) go(LAST, false)
        setOutline(input.checked)
        return
      }
      svg.classList.toggle(`is-${key}`, input.checked)
    })
  })

  // Crosshair with coordinates in u (y up), snapping to the step's key points.
  function toSvg(e: PointerEvent): Pt | null {
    const m = svg!.getScreenCTM()
    if (!m) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return [p.x, p.y]
  }

  function showCross(e: PointerEvent) {
    const q = toSvg(e)
    if (!q) return
    const u = Number(svg!.style.getPropertyValue('--u')) || 1
    let x = q[0]
    let y = q[1]
    let name = ''
    let best = SNAP_PX * u
    for (const p of STEPS[step].points) {
      const d = Math.hypot(p.p[0] - x, p.p[1] - y)
      if (d < best) { best = d; x = p.p[0]; y = p.p[1]; name = p.k ? t(p.k, p.k) : '' }
    }
    const snapped = name !== '' || best < SNAP_PX * u
    const shown = snapped ? [x, y] : [Math.round(x), Math.round(y)]
    cross.setAttribute('visibility', 'visible')
    cross.classList.toggle('is-snap', snapped)
    crossH.setAttribute('d', `M${box[0]} ${shown[1]}H${box[0] + box[2]}`)
    crossV.setAttribute('d', `M${shown[0]} ${box[1]}V${box[1] + box[3]}`)
    crossDot.setAttribute('cx', String(shown[0]))
    crossDot.setAttribute('cy', String(shown[1]))
    tagText.textContent = `${name ? name + '  ' : ''}(${fmt(shown[0])}, ${fmt(-shown[1])})`
    tagText.setAttribute('x', '14')
    const local = tagText.getComputedTextLength() + 28
    const tw = local * u
    const th = 46 * u
    tagRect.setAttribute('width', fmt(local))
    const right = shown[0] + 14 * u + tw > box[0] + box[2]
    const up = shown[1] - 14 * u - th < box[1]
    const tx = right ? shown[0] - 14 * u - tw : shown[0] + 14 * u
    const ty = up ? shown[1] + 14 * u : shown[1] - 14 * u - th
    tag.setAttribute('transform', `translate(${fmt(tx)} ${fmt(ty)}) scale(${fmt(u)})`)
  }

  svg.addEventListener('pointermove', showCross)
  svg.addEventListener('pointerdown', showCross)
  svg.addEventListener('pointerleave', () => cross.setAttribute('visibility', 'hidden'))

  window.addEventListener('langchanged', () => {
    renderPoints(STEPS[step], 0)
    syncPlay()
  })
  new ResizeObserver(() => updateScale()).observe(svg)

  render(false)

  // Autoplay once, the first time the construction scrolls into view.
  if (!reduced) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      io.disconnect()
      go(0)
      play()
    }, { threshold: 0.45 })
    io.observe(svg)
  }
}
