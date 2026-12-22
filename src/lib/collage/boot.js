// Home collage: generates the chunks in a Web Worker after the first paint,
// inserts them as SVG, runs the lights and the accessibility panel. The
// skeleton (chip, sections and spine) is static HTML that works without it.
import { World as W } from './world.js'
import { createRenderer } from './render.js'
import { SKELETONS } from './skeleton.js'

const MOTION_KEY = 'collage-motion'
// Animation quality: 2 full, 1 lite (pulses only), 0 static. It starts from
// what the device says about itself, then the lights measure real frame
// times and step it down if the device cannot keep up. A downgrade is
// remembered for a while so the next visit starts where it ended.
const QUALITY_KEY = 'collage-quality'
const QUALITY_DAYS = 14

const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
  del: k => { try { localStorage.removeItem(k) } catch (e) {} },
}

export function startCollage(stage, library, settings) {
  const html = document.documentElement
  const svg = stage.querySelector('.cg-svg')
  const layer = stage.querySelector('.cg-layer')
  const canvas = stage.querySelector('.cg-lights')
  const probe = stage.querySelector('.cg-probe')
  const nodes = [...stage.querySelectorAll('[data-node]')]
  const lib = W.prepareLibrary(library)
  const readLayout = () => {
    const name = getComputedStyle(probe).getPropertyValue('--layout').trim()
    return SKELETONS[name] ? name : 'ring'
  }
  let layout = readLayout()
  let skeletonData = SKELETONS[layout]
  let skeleton = W.prepareSkeleton(skeletonData)
  const cores = navigator.hardwareConcurrency || 4
  const renderer = createRenderer(layer, svg, library)
  // Lights and vector animations are the heaviest part: they load when the
  // collage is in place and the main thread is idle.
  let fx = null
  let lightsLoading = null
  const accentColor = () => getComputedStyle(html).getPropertyValue('--color-primary').trim() || '#008888'
  const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)')

  function qualityHint() {
    let level = 2
    const mem = navigator.deviceMemory || 4
    if (navigator.connection && navigator.connection.saveData) level = 1
    if (cores <= 2 || mem <= 1) level = 1
    if (reduceQuery.matches) level = Math.min(level, 1)
    return { level }
  }

  function initialQuality() {
    const q = qualityHint()
    try {
      const saved = JSON.parse(store.get(QUALITY_KEY))
      if (saved && saved.until > Date.now() && saved.level < q.level) return { level: saved.level }
    } catch (e) {}
    return q
  }

  const quality = { ...initialQuality(), strikes: 0 }

  const state = {
    seed: '',
    gen: 0,
    graph: null,
    lights: null,
    metrics: null,
    chunks: [],
    requested: new Set(),
    inbox: [],
    flushing: false,
    motion: store.get(MOTION_KEY) !== 'off',
    timings: null,
    focus: null,
    touchTimer: 0,
    visible: true,
  }

  function measure() {
    const r = stage.getBoundingClientRect()
    return { w: r.width, h: r.height, u: probe.getBoundingClientRect().width / 100 }
  }

  const viewRect = m => ({ x: -m.w / 2 / m.u, y: -m.h / 2 / m.u, w: m.w / m.u, h: m.h / m.u })

  function chunksIn(v) {
    const C = W.CHUNK
    const out = []
    for (let cy = Math.floor(v.y / C); cy <= Math.floor((v.y + v.h) / C); cy++) {
      for (let cx = Math.floor(v.x / C); cx <= Math.floor((v.x + v.w) / C); cx++) {
        const dx = Math.max(0, cx * C, -(cx * C + C))
        const dy = Math.max(0, cy * C, -(cy * C + C))
        out.push({ cx, cy, d: Math.hypot(dx, dy) })
      }
    }
    return out.sort((a, b) => a.d - b.d)
  }

  function applyMetrics(m) {
    state.metrics = m
    const v = viewRect(m)
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`)
    stage.style.setProperty('--sw', (1.25 / m.u).toFixed(4))
    stage.style.setProperty('--vsw', (1.25 / m.u / W.VECTOR_SCALE).toFixed(4))
    if (state.lights) state.lights.resize(m.w, m.h, m.u)
  }

  // A Web Worker built from world.js's own source (no second download), so
  // wiring chunks never blocks taps; the main thread only inserts the SVG.
  // Falls back to the main thread in small slices if workers are unavailable.
  function createBackend() {
    let listener = null
    if (typeof Worker !== 'undefined') {
      try {
        const src = `const W = (${W.source})(self)
let world = null
let gen = 0
self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    gen = data.gen
    world = W.createWorld({ seed: data.seed, library: W.prepareLibrary(data.library), skeleton: W.prepareSkeleton(data.skeleton) })
  } else if (data.gen === gen) {
    const diff = world.activate(data.cx, data.cy)
    if (diff) self.postMessage({ gen, diff })
  }
}`
        const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
        worker.onmessage = e => listener && listener(e.data)
        const slim = { vectors: library.vectors.map(({ body, title, ...v }) => v) }
        return {
          init: (seed, gen) => worker.postMessage({ type: 'init', seed, gen, library: slim, skeleton: skeletonData }),
          request: (c, gen) => worker.postMessage({ type: 'activate', cx: c.cx, cy: c.cy, gen }),
          listen: fn => { listener = fn },
        }
      } catch (e) {}
    }
    let world = null
    let gen = 0
    const queue = []
    let pumping = false
    const pump = () => {
      if (pumping) return
      pumping = true
      requestAnimationFrame(function step() {
        const t0 = performance.now()
        while (queue.length && performance.now() - t0 < 6) {
          const c = queue.shift()
          if (c.gen !== gen) continue
          const diff = world.activate(c.cx, c.cy)
          if (diff && listener) listener({ gen, diff })
        }
        if (queue.length) requestAnimationFrame(step)
        else pumping = false
      })
    }
    return {
      init: (seed, g) => {
        gen = g
        queue.length = 0
        world = W.createWorld({ seed, library: lib, skeleton })
      },
      request: (c, g) => {
        queue.push({ ...c, gen: g })
        pump()
      },
      listen: fn => { listener = fn },
    }
  }

  const backend = createBackend()
  backend.listen(msg => {
    if (msg.gen !== state.gen) return
    state.inbox.push(msg)
    if (state.flushing) return
    state.flushing = true
    requestAnimationFrame(flush)
  })

  function flush() {
    state.flushing = false
    for (const { diff } of state.inbox.splice(0)) {
      renderer.apply(diff)
      state.graph.apply(diff)
      state.chunks = state.chunks.filter(x => x.key !== diff.added.key).concat(diff.added)
    }
    if (state.chunks.length < state.requested.size) return
    state.timings.total = performance.now() - state.timings.start
    if (state.lights) state.lights.graphChanged()
    else whenIdle(initLights)
  }

  function enqueueVisible() {
    for (const c of chunksIn(viewRect(state.metrics))) {
      const key = `${c.cx}:${c.cy}`
      if (state.requested.has(key)) continue
      state.requested.add(key)
      backend.request(c, state.gen)
    }
  }

  function build(seed) {
    state.seed = seed
    state.gen++
    state.graph = W.createGraph()
    state.graph.addSkeleton(skeleton)
    state.chunks = []
    state.inbox = []
    state.requested = new Set()
    state.timings = { start: performance.now(), total: 0 }
    if (fx) fx.clear()
    renderer.clear()
    layer.classList.toggle('anim-fade', state.motion)
    if (state.lights) {
      state.lights.graph = state.graph
      state.lights.emitted.clear()
      state.lights.pulses = []
      state.lights.flashes = []
      state.lights.setTarget(state.focus || 'n:title', !!state.focus)
    }
    backend.init(seed, state.gen)
    enqueueVisible()
  }

  function whenIdle(fn) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1200 })
    else setTimeout(fn, 200)
  }

  function loadLights() {
    if (!lightsLoading) {
      lightsLoading = Promise.all([import('./lights.js'), import('./fx.js'), import('./fx-vectors.js')]).then(([{ Lights }, { Fx }]) => {
        fx = Fx.createManager({ library, itemEl: renderer.itemEl, maxLive: cores >= 8 ? 16 : cores >= 4 ? 10 : 6 })
        return Lights
      })
    }
    return lightsLoading
  }

  async function initLights() {
    if (!state.motion || state.lights || quality.level === 0) return
    const Lights = await loadLights()
    if (!state.motion || state.lights || quality.level === 0) return
    const m = state.metrics
    fx.refresh(accentColor())
    fx.setEnabled(quality.level >= 2)
    state.lights = new Lights(canvas, state.graph, { onArrive: arrive, fx, level: quality.level, onStats })
    state.lights.resize(m.w, m.h, m.u)
    state.lights.setTarget(state.focus || 'n:title', !!state.focus)
    state.lights.start()
    syncPause()
  }

  function onStats({ median, p90 }) {
    if (quality.level === 0) return
    // Frames while the chunks are still being inserted do not count.
    const t = state.timings
    if (!t || !t.total || performance.now() - (t.start + t.total) < 1000) return
    const slow = quality.level === 2 ? median > 22 || p90 > 50 : median > 36
    // Two slow windows in a row step down; a very slow one (under ~22 fps) at once.
    quality.strikes = slow ? quality.strikes + (median > 45 ? 2 : 1) : 0
    if (quality.strikes < 2) return
    quality.level--
    quality.strikes = 0
    store.set(QUALITY_KEY, JSON.stringify({ level: quality.level, until: Date.now() + QUALITY_DAYS * 864e5 }))
    if (quality.level === 0) {
      destroyLights()
      if (state.focus) renderer.highlight(edgesNear(state.focus, 3))
    } else if (state.lights) state.lights.setLevel(quality.level)
  }

  function destroyLights() {
    if (!state.lights) return
    state.lights.pause()
    state.lights.pulses = []
    state.lights.flashes = []
    state.lights.draw()
    state.lights = null
  }

  function syncPause() {
    if (!state.lights) return
    if (state.visible && !document.hidden) state.lights.resume()
    else state.lights.pause()
  }

  function arrive(id) {
    const el = nodes.find(n => 'n:' + n.dataset.node === id)
    if (!el || !state.lights) return
    const [r, g, b] = state.lights.rgb
    el.animate(
      [{ boxShadow: `0 0 0 1px rgb(${r},${g},${b}), 0 0 2rem 0.2rem rgba(${r},${g},${b},.55)` }, { boxShadow: `0 0 0 1px rgb(${r},${g},${b}), 0 0 1.5rem -0.3rem rgba(${r},${g},${b},.5)` }],
      { duration: 380, easing: 'ease-out' }
    )
  }

  function edgesNear(id, depth) {
    const out = []
    const seen = new Set([id])
    let frontier = [id]
    for (let d = 0; d < depth; d++) {
      const next = []
      for (const vid of frontier) {
        const v = state.graph.verts.get(vid)
        if (!v) continue
        for (const e of v.adj) {
          out.push(e.id)
          const o = e.a === vid ? e.b : e.a
          if (!seen.has(o)) {
            seen.add(o)
            next.push(o)
          }
        }
      }
      frontier = next
    }
    return out
  }

  function focusNode(el, touch) {
    const id = 'n:' + el.dataset.node
    state.focus = id
    for (const n of nodes) n.classList.toggle('is-target', n === el)
    if (state.lights) {
      state.lights.setTarget(id, true)
      state.lights.burst(touch ? 12 : 5)
    } else if (state.graph) renderer.highlight(edgesNear(id, 3))
  }

  function blurNode() {
    state.focus = null
    for (const n of nodes) n.classList.remove('is-target')
    renderer.highlight(null)
    if (state.lights) state.lights.setTarget('n:title', false)
  }

  for (const el of nodes) {
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') focusNode(el, false) })
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') blurNode() })
    el.addEventListener('focus', () => focusNode(el, false))
    el.addEventListener('blur', blurNode)
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return
      focusNode(el, true)
      clearTimeout(state.touchTimer)
      state.touchTimer = setTimeout(blurNode, 1800)
    })
  }

  function refreshColors() {
    if (state.lights) state.lights.refresh()
    if (fx) fx.refresh(accentColor())
  }

  function setMotion(on) {
    state.motion = on
    store.set(MOTION_KEY, on ? 'on' : 'off')
    // Turning animations on by hand forgets an automatic downgrade.
    if (on) {
      store.del(QUALITY_KEY)
      Object.assign(quality, qualityHint(), { strikes: 0 })
      initLights()
    } else {
      destroyLights()
      if (state.focus) renderer.highlight(edgesNear(state.focus, 3))
    }
  }

  // Accessibility panel: opens next to its node, on the side with room, and
  // always inside the stage. Closes with Esc or a tap outside.
  const panel = stage.querySelector('.cg-a11y')
  const panelBtn = stage.querySelector('[data-act="a11y"]')
  const motionSwitch = panel.querySelector('[data-act="motion"]')

  function placePanel() {
    const s = stage.getBoundingClientRect()
    const n = panelBtn.getBoundingClientRect()
    const p = panel.getBoundingClientRect()
    const gap = 10
    let left = n.left + n.width / 2 - s.left > s.width / 2 ? n.right - s.left - p.width : n.left - s.left
    let top = n.top + n.height / 2 - s.top > s.height / 2 ? n.top - s.top - p.height - gap : n.bottom - s.top + gap
    left = Math.max(gap, Math.min(s.width - p.width - gap, left))
    top = Math.max(gap, Math.min(s.height - p.height - gap, top))
    panel.style.left = left + 'px'
    panel.style.top = top + 'px'
  }

  function syncPanel() {
    const theme = html.dataset.theme
    for (const r of panel.querySelectorAll('[name="cg-theme"]')) r.checked = r.value === theme
    for (const r of panel.querySelectorAll('[name="cg-lang"]')) r.checked = r.value === (window.__lang || 'es')
    motionSwitch.checked = state.motion
  }

  function setPanel(open) {
    panel.hidden = !open
    panelBtn.setAttribute('aria-expanded', String(open))
    if (!open) return
    syncPanel()
    placePanel()
    ;(panel.querySelector('input:checked') || panel.querySelector('input')).focus()
  }

  panelBtn.addEventListener('click', () => setPanel(panel.hidden))
  panel.querySelector('[data-act="new"]').addEventListener('click', () => build(W.randomSeed()))
  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !e.target.closest('.cg-a11y, [data-act="a11y"]')) setPanel(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || panel.hidden) return
    setPanel(false)
    panelBtn.focus()
  })
  panel.addEventListener('change', e => {
    const t = e.target
    if (t.name === 'cg-theme') settings.setTheme(t.value)
    else if (t.name === 'cg-lang') settings.setLang(t.value)
    else if (t === motionSwitch) setMotion(t.checked)
  })
  window.addEventListener('langchanged', () => { if (!panel.hidden) placePanel() })

  new MutationObserver(refreshColors).observe(html, { attributes: true, attributeFilter: ['data-theme', 'style'] })
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refreshColors)
  document.addEventListener('visibilitychange', syncPause)
  new IntersectionObserver(entries => {
    state.visible = entries[0].isIntersecting
    syncPause()
  }).observe(stage)

  let resizeTimer = 0
  new ResizeObserver(() => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      const m = measure()
      const old = state.metrics
      if (old && Math.abs(old.w - m.w) < 1 && Math.abs(old.h - m.h) < 1 && Math.abs(old.u - m.u) < 0.01) return
      applyMetrics(m)
      if (!panel.hidden) placePanel()
      const next = readLayout()
      if (next !== layout) {
        layout = next
        skeletonData = SKELETONS[layout]
        skeleton = W.prepareSkeleton(skeletonData)
        if (state.timings) build(state.seed)
      } else if (state.timings) enqueueVisible()
    }, 120)
  }).observe(stage)

  applyMetrics(measure())
  requestAnimationFrame(() => requestAnimationFrame(() => build(W.randomSeed())))
}
