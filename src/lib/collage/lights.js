// Quality levels: 2 full (pulses and vector animations), 1 lite (fewer,
// shorter pulses, no vector animations). Level 0 never creates the lights.
const LEVELS = {
  2: { maxPulses: 90, tail: 6, rate: 1, dpr: 2 },
  1: { maxPulses: 36, tail: 3, rate: 1.7, dpr: 1.25 },
}
// Frame times are reported every 90 frames or 2 s, whichever comes first.
const STATS_FRAMES = 90
const STATS_MS = 2000
const TAIL_SECONDS = 0.16
const HEAD_PX = 22
// Each visible vector emits about once per EMIT_EVERY_MS, whatever the screen.
const EMIT_EVERY_MS = 12000
const AMBIENT_MS = [70, 480]
const HOVER_MS = 60

function rgbOf(color) {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r, gr, b]
}

function sprite([r, g, b], size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, `rgba(${r},${g},${b},.95)`)
  grad.addColorStop(0.22, `rgba(${r},${g},${b},.5)`)
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return c
}

export class Lights {
  constructor(canvas, graph, { onArrive, fx, level = 2, onStats } = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.graph = graph
    this.onArrive = onArrive
    this.fx = fx || null
    this.onStats = onStats
    this.level = level
    this.q = LEVELS[level] || LEVELS[2]
    this.deltas = []
    this.streak = 0
    this.pulses = []
    this.flashes = []
    this.emitted = new Map()
    this.sources = 0
    this.target = null
    this.dist = null
    this.hover = false
    this.ambient = false
    this.paused = false
    this.running = false
    this.timer = 0
    this.frames = 0
    this.fps = 0
    this.fpsT = 0
    this.view = { w: 1, h: 1, u: 1, dpr: 1 }
    this.frame = this.frame.bind(this)
    this.refresh()
  }

  setLevel(level) {
    this.level = level
    this.q = LEVELS[level] || LEVELS[1]
    if (this.fx) this.fx.setEnabled(level >= 2)
    const { w, h, u } = this.view
    this.resize(w, h, u)
  }

  resize(w, h, u) {
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr)
    this.view = { w, h, u, dpr }
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.speed = Math.min(560, Math.max(300, 42 * u)) / u
    this.refresh()
  }

  refresh() {
    const cs = getComputedStyle(document.documentElement)
    this.rgb = rgbOf(cs.getPropertyValue('--color-primary').trim() || '#008888')
    const [r, g, b] = rgbOf(cs.getPropertyValue('--color-bg').trim() || '#fff')
    this.dark = 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
    this.sprite = sprite(this.rgb, Math.round(64 * this.view.dpr))
    this.draw()
  }

  graphChanged() {
    if (this.target) this.dist = this.graph.bfs(this.target)
  }

  setTarget(id, hover) {
    this.target = id
    this.hover = !!hover
    this.dist = id ? this.graph.bfs(id) : null
    this.schedule()
  }

  start() {
    this.ambient = true
    this.schedule()
  }

  pause() {
    this.paused = true
    clearTimeout(this.timer)
  }

  resume() {
    if (!this.paused) return
    this.paused = false
    this.schedule()
    this.kick()
  }

  schedule() {
    clearTimeout(this.timer)
    if (this.paused || !this.ambient) return
    const [a, b] = AMBIENT_MS
    const base = Math.min(b, Math.max(a, EMIT_EVERY_MS / Math.max(1, this.sources))) * this.q.rate
    const ms = this.hover ? HOVER_MS : base * (0.6 + Math.random() * 0.8)
    this.timer = setTimeout(() => {
      this.spawn()
      this.schedule()
    }, ms)
  }

  burst(n) {
    for (let i = 0; i < n; i++) this.spawn()
  }

  inView(v) {
    const { w, h, u } = this.view
    return Math.abs(v.cx) * u < w / 2 && Math.abs(v.cy) * u < h / 2
  }

  next(v, from) {
    const opts = v.adj.filter(e => e !== from && !e.dead)
    if (!opts.length) return null
    let pick = opts
    if (this.dist && this.dist.has(v.id)) {
      const dv = this.dist.get(v.id)
      const down = opts.filter(e => this.dist.get(e.a === v.id ? e.b : e.a) === dv - 1)
      if (down.length) pick = down
    }
    const e = pick[Math.floor(Math.random() * pick.length)]
    return { e, dir: e.a === v.id ? 1 : -1 }
  }

  // Every visible vector takes turns: of a few random candidates, the one that
  // emitted longest ago goes next. While a link is pointed at, sources near it
  // are preferred so the feedback is immediate.
  spawn() {
    if (this.paused || this.pulses.length >= this.q.maxPulses) return
    const pool = []
    const near = []
    for (const v of this.graph.verts.values()) {
      if (v.kind !== 'item' || !v.adj.length || !this.inView(v)) continue
      pool.push(v)
      if (this.hover && this.dist) {
        const d = this.dist.get(v.id)
        if (d !== undefined && d >= 2 && d <= 10) near.push(v)
      }
    }
    this.sources = pool.length
    const list = near.length ? near : pool
    if (!list.length) return
    let v = null
    for (let k = 0; k < 4; k++) {
      const c = list[Math.floor(Math.random() * list.length)]
      if (!v || (this.emitted.get(c.id) || 0) < (this.emitted.get(v.id) || 0)) v = c
    }
    const step = this.next(v, null)
    if (!step) return
    this.emitted.set(v.id, performance.now())
    const speed = this.speed * (0.85 + Math.random() * 0.3) * (this.hover ? 1.5 : 1)
    const p = { e: step.e, dir: step.dir, d: 0, speed, hold: 0, life: 14 }
    const inner = this.fx && this.fx.pass(v, null, this.startOf(step), speed, this.animates(v))
    if (inner) {
      inner.then = step
      p.e = inner
      p.dir = 1
    } else this.flash(v, 0.3)
    this.pulses.push(p)
    this.kick()
  }

  flash(v, a) {
    if (v.kind === 'port' || v.kind === 'node') return
    this.flashes.push({ x: v.cx, y: v.cy, s: Math.max(v.w, v.h, 2.5) * 1.3, a, t: 0, life: 0.5 })
  }

  animates(v) {
    return this.level >= 2 && this.inView(v)
  }

  startOf(step) {
    return step.dir === 1 ? step.e.samples[0] : step.e.samples[step.e.samples.length - 1]
  }

  advance(p, dt) {
    p.life -= dt
    if (p.life <= 0 || p.e.dead) return false
    if (p.hold > 0) {
      p.hold -= dt
      if (p.hold > 0) return true
      p.e = p.ne
      p.dir = p.nd
      p.d = -p.hold * p.speed
      p.hold = 0
      if (p.e.dead) return false
    }
    p.d += p.speed * dt
    while (p.d >= p.e.len) {
      const over = p.d - p.e.len
      if (p.e.inner) {
        if (!p.e.then) return false
        p.dir = p.e.then.dir
        p.e = p.e.then.e
        p.d = over
        if (p.e.dead) return false
        continue
      }
      const vid = p.dir === 1 ? p.e.b : p.e.a
      const v = this.graph.verts.get(vid)
      if (!v) return false
      if (vid === this.target) {
        if (this.onArrive) this.onArrive(vid)
        return false
      }
      const nx = this.next(v, p.e)
      const entry = p.dir === 1 ? p.e.samples[p.e.samples.length - 1] : p.e.samples[0]
      if (v.kind === 'item' && this.fx) {
        const inner = this.fx.pass(v, entry, nx ? this.startOf(nx) : null, p.speed, this.animates(v))
        if (inner) {
          if (!nx) return false
          inner.then = nx
          p.e = inner
          p.dir = 1
          p.d = over
          continue
        }
      }
      if (!nx) return false
      const exit = this.startOf(nx)
      const gap = Math.hypot(exit[0] - entry[0], exit[1] - entry[1])
      if (v.kind !== 'port' && gap > 0.01) {
        this.flash(v, v.kind === 'via' ? 0.22 : 0.32)
        p.hold = Math.max(0.04, gap / p.speed) - over / p.speed
        p.ne = nx.e
        p.nd = nx.dir
        p.d = p.e.len
        return true
      }
      p.e = nx.e
      p.dir = nx.dir
      p.d = over
    }
    return true
  }

  kick() {
    if (this.running || this.paused) return
    this.running = true
    this.last = performance.now()
    requestAnimationFrame(this.frame)
  }

  frame(now) {
    if (this.paused) {
      this.running = false
      this.streak = 0
      return
    }
    const raw = now - this.last
    const dt = Math.min(0.05, raw / 1000)
    this.last = now
    if (this.streak++ > 0 && this.onStats) {
      this.deltas.push(raw)
      this.deltaSum = (this.deltaSum || 0) + raw
      if (this.deltas.length >= STATS_FRAMES || (this.deltaSum >= STATS_MS && this.deltas.length >= 20)) {
        this.deltaSum = 0
        const s = this.deltas.sort((a, b) => a - b)
        this.onStats({ median: s[s.length >> 1], p90: s[Math.floor(s.length * 0.9)] })
        this.deltas = []
      }
    }
    this.pulses = this.pulses.filter(p => this.advance(p, dt))
    this.flashes = this.flashes.filter(f => (f.t += dt) < f.life)
    this.draw()
    this.frames++
    if (now - this.fpsT > 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsT))
      this.frames = 0
      this.fpsT = now
    }
    if (this.pulses.length || this.flashes.length) requestAnimationFrame(this.frame)
    else {
      this.running = false
      this.streak = 0
      this.fps = 0
    }
  }

  draw() {
    const { ctx, canvas, graph } = this
    const { w, h, u, dpr } = this.view
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!this.pulses.length && !this.flashes.length) return
    const S = u * dpr
    const ox = (w / 2) * dpr
    const oy = (h / 2) * dpr
    const X = x => ox + x * S
    const Y = y => oy + y * S
    ctx.globalCompositeOperation = this.dark ? 'lighter' : 'source-over'

    for (const f of this.flashes) {
      const k = 1 - f.t / f.life
      ctx.globalAlpha = f.a * k * k
      const s = f.s * S
      ctx.drawImage(this.sprite, X(f.x) - s / 2, Y(f.y) - s / 2, s, s)
    }

    const [r, g, b] = this.rgb
    const moving = this.pulses.filter(p => p.hold <= 0)
    const heads = moving.map(p => graph.pointAt(p.e, p.dir === 1 ? p.d : p.e.len - p.d))
    ctx.lineCap = 'round'
    ctx.lineWidth = 2.2 * dpr
    ctx.strokeStyle = `rgb(${r},${g},${b})`
    const tail = this.q.tail
    for (let k = 0; k < tail; k++) {
      ctx.globalAlpha = 0.75 * (1 - k / tail)
      ctx.beginPath()
      for (const p of moving) {
        const step = (p.speed * TAIL_SECONDS) / tail
        const d1 = Math.max(0, p.d - k * step)
        const d2 = Math.max(0, p.d - (k + 1) * step)
        if (d1 === d2) continue
        const a = graph.pointAt(p.e, p.dir === 1 ? d1 : p.e.len - d1)
        const c = graph.pointAt(p.e, p.dir === 1 ? d2 : p.e.len - d2)
        ctx.moveTo(X(a[0]), Y(a[1]))
        ctx.lineTo(X(c[0]), Y(c[1]))
      }
      ctx.stroke()
    }

    const hs = HEAD_PX * dpr
    ctx.globalAlpha = 1
    for (const [x, y] of heads) ctx.drawImage(this.sprite, X(x) - hs / 2, Y(y) - hs / 2, hs, hs)
    ctx.fillStyle = this.dark ? 'rgba(255,255,255,.9)' : `rgb(${r},${g},${b})`
    ctx.beginPath()
    for (const [x, y] of heads) {
      ctx.moveTo(X(x) + 1.6 * dpr, Y(y))
      ctx.arc(X(x), Y(y), 1.6 * dpr, 0, Math.PI * 2)
    }
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}
