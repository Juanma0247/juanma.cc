export const texts = scope => (key, fallback) =>
  window.i18nGet ? window.i18nGet(`games.${scope}.${key}`, fallback) : fallback

export const fill = (text, vars) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), text)

export const formatTime = seconds => {
  const parts = [[Math.floor(seconds / 3600), 'h'], [Math.floor(seconds / 60) % 60, 'min'], [seconds % 60, 's']]
  const first = parts.findIndex(([n]) => n > 0)
  return parts.slice(first < 0 ? 2 : first).map(([n, unit]) => `${n}\u00a0${unit}`).join('\u00a0')
}

const STEPS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

// The cell an arrow key leads to, going around the edges.
export const moveInGrid = (i, key, rows, cols) => {
  const [dr, dc] = STEPS[key]
  return ((Math.floor(i / cols) + dr + rows) % rows) * cols + ((i % cols) + dc + cols) % cols
}

export const store = key => ({
  read() {
    try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
  },
  write(value) {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
  },
})

// Counts seconds of play: it stops while the page is hidden.
export class Clock {
  constructor(onTick) {
    this.seconds = 0
    this.on = false
    this.timer = null
    this.onTick = onTick
    document.addEventListener('visibilitychange', () => this.sync())
  }

  start() {
    this.on = true
    this.sync()
  }

  stop() {
    this.on = false
    this.sync()
  }

  reset(seconds = 0) {
    this.stop()
    this.seconds = seconds
    this.onTick()
  }

  sync() {
    const run = this.on && !document.hidden
    if (run === Boolean(this.timer)) return
    if (run) {
      this.timer = setInterval(() => {
        this.seconds++
        this.onTick()
      }, 1000)
    } else {
      clearInterval(this.timer)
      this.timer = null
    }
  }
}
