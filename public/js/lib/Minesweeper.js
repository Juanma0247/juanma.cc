import { texts, fill, formatTime, moveInGrid, store, Clock } from '/js/core/games.js'

const t = texts('minesweeper')

export const SIZE = { min: 5, max: 40 }
const MINE_SHARE = 0.2
const HOLD = 400
const CLOSED = 0
const OPEN = 1
const FLAG = 2

export const minesFor = (rows, cols) => Math.floor(rows * cols * MINE_SHARE)

// The (up to 8) squares around one.
export const around = (i, rows, cols) => {
  const r = Math.floor(i / cols)
  const c = i % cols
  const list = []
  for (let y = Math.max(r - 1, 0); y <= Math.min(r + 1, rows - 1); y++) {
    for (let x = Math.max(c - 1, 0); x <= Math.min(c + 1, cols - 1); x++) {
      if (y !== r || x !== c) list.push(y * cols + x)
    }
  }
  return list
}

// Places the mines away from the first square and its neighbors, so the first move always opens an area.
export const layMines = (rows, cols, first) => {
  const safe = new Set([first, ...around(first, rows, cols)])
  const spots = [...Array(rows * cols).keys()].filter(i => !safe.has(i))
  const count = minesFor(rows, cols)
  for (let k = 0; k < count; k++) {
    const j = k + Math.floor(Math.random() * (spots.length - k))
    ;[spots[k], spots[j]] = [spots[j], spots[k]]
  }
  return spots.slice(0, count)
}

// How many mines surround each square; -1 where there is a mine.
export const countAround = (rows, cols, mines) => {
  const near = Array(rows * cols).fill(0)
  mines.forEach(i => around(i, rows, cols).forEach(k => { near[k]++ }))
  mines.forEach(i => { near[i] = -1 })
  return near
}

// The squares that open with one move: just that one, or the whole empty area and its border.
export const reach = (i, rows, cols, near, state) => {
  const found = new Set([i])
  for (const k of found) {
    if (near[k] === 0) around(k, rows, cols).forEach(n => { if (state[n] === CLOSED) found.add(n) })
  }
  return [...found]
}

export const points = (opened, seconds) => Math.max(0, 25 * opened - seconds)

class Minesweeper {
  constructor() {
    const el = id => document.getElementById(id)
    this.form = el('mineOptions')
    this.inputs = [el('mineRows'), el('mineCols')]
    this.errorEl = el('mineError')
    this.statusEl = el('mineStatus')
    this.grid = el('mineGrid')
    this.stats = Object.fromEntries(['time', 'cleared', 'mines', 'score'].map(name => [name, el(`mineStat-${name}`)]))
    this.saved = store('minesweeper-v1')
    this.clock = new Clock(() => this.renderStats())
  }

  // As many columns as fit without scrolling (the empty grid is as wide as it can be), and more rows on narrow screens.
  defaultSize() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const cols = Math.min(24, Math.floor((this.grid.clientWidth / rem - 0.4) / 1.85))
    return cols < 16 ? [14, Math.max(cols, SIZE.min)] : [10, cols]
  }

  load({ rows, cols, mines = null, state, seconds = 0 }) {
    Object.assign(this, { rows, cols, mines, state: state ?? Array(rows * cols).fill(CLOSED), boom: -1, current: 0, end: '' })
    this.near = mines ? countAround(rows, cols, mines) : null
    this.opened = this.state.filter(s => s === OPEN).length
    this.inputs[0].value = rows
    this.inputs[1].value = cols
    this.build()
    this.clock.reset(seconds)
    this.renderStatus()
  }

  save() {
    const { rows, cols, mines, state } = this
    this.saved.write(mines && !this.end ? { rows, cols, mines, state: state.join(''), seconds: this.clock.seconds } : { rows, cols })
  }

  restore() {
    const game = this.saved.read()
    const valid = n => Number.isInteger(n) && n >= SIZE.min && n <= SIZE.max
    if (!game || !valid(game.rows) || !valid(game.cols)) return false
    const { rows, cols, mines, state, seconds } = game
    const total = rows * cols
    const whole = Array.isArray(mines) && mines.length === minesFor(rows, cols) && mines.every(i => Number.isInteger(i) && i >= 0 && i < total)
      && typeof state === 'string' && state.length === total && /^[012]+$/.test(state)
    this.load(whole ? { rows, cols, mines, state: [...state].map(Number), seconds: seconds || 0 } : { rows, cols })
    return true
  }

  build() {
    this.grid.style.setProperty('--cols', this.cols)
    this.grid.classList.remove('is-lost', 'is-won')
    const cells = document.createDocumentFragment()
    this.cells = this.state.map((_, i) => {
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.dataset.i = i
      cell.tabIndex = i ? -1 : 0
      cells.appendChild(cell)
      return cell
    })
    this.grid.replaceChildren(cells)
    this.cells.forEach((_, i) => this.paint(i))
  }

  paint(i) {
    const cell = this.cells[i]
    const open = this.state[i] === OPEN
    const flag = this.state[i] === FLAG
    const mine = this.end && this.near[i] < 0
    let look = open ? 'is-open' : flag ? 'is-flag' : ''
    if (mine) look = i === this.boom ? 'is-mine is-boom' : 'is-mine'
    else if (flag && this.end) look = 'is-flag is-wrong'
    cell.className = look ? `mine-cell ${look}` : 'mine-cell'
    cell.textContent = open ? this.near[i] : ''
    if (open) cell.dataset.n = this.near[i]
    const what = mine ? t('cellMine', 'mine')
      : open ? fill(t('cellOpen', 'mines around: {n}'), { n: this.near[i] })
      : flag ? t('cellFlag', 'flagged') : t('cellClosed', 'closed')
    cell.setAttribute('aria-label', `${fill(t('cell', 'Row {r}, column {c}'), { r: Math.floor(i / this.cols) + 1, c: (i % this.cols) + 1 })}: ${what}`)
  }

  open(i) {
    if (this.end || this.state[i] !== CLOSED) return
    if (!this.mines) {
      this.mines = layMines(this.rows, this.cols, i)
      this.near = countAround(this.rows, this.cols, this.mines)
    }
    this.clock.start()
    if (this.near[i] < 0) {
      this.boom = i
      this.finish('lost')
      return
    }
    const fresh = reach(i, this.rows, this.cols, this.near, this.state)
    fresh.forEach(k => { this.state[k] = OPEN })
    this.opened += fresh.length
    if (this.opened === this.state.length - this.mines.length) this.finish('won')
    else {
      fresh.forEach(k => this.paint(k))
      this.after()
    }
  }

  flag(i) {
    if (this.end || this.state[i] === OPEN) return false
    this.state[i] = this.state[i] === FLAG ? CLOSED : FLAG
    if (this.mines) this.clock.start()
    this.paint(i)
    this.after()
    return true
  }

  finish(end) {
    this.end = end
    this.clock.stop()
    this.cells.forEach((_, i) => this.paint(i))
    this.grid.classList.add(`is-${end}`)
    this.after()
  }

  after() {
    this.renderStats()
    this.renderStatus()
    this.save()
  }

  renderStats() {
    const { rows, cols, opened } = this
    const mines = minesFor(rows, cols)
    const lang = window.__lang || 'es'
    const cleared = Math.floor((100 * opened) / (rows * cols - mines)) / 100
    const values = {
      time: `${t('statTime', 'Time')}: ${formatTime(this.clock.seconds)}`,
      cleared: `${t('statCleared', 'Cleared')}: ${cleared.toLocaleString(lang, { style: 'percent' })}`,
      mines: `${t('statMines', 'Mines')}: ${mines}`,
      score: `${t('statScore', 'Points')}: ${points(opened, this.clock.seconds).toLocaleString(lang)}`,
    }
    Object.keys(values).forEach(name => { this.stats[name].textContent = values[name] })
  }

  renderStatus() {
    this.statusEl.textContent = this.end === 'won' ? fill(t('won', 'Cleared in {time}!'), { time: formatTime(this.clock.seconds) })
      : this.end ? t('lost', 'Boom! There was a mine there.')
      : this.mines ? '' : t('ready', 'Open any square: the first one never has a mine.')
    this.statusEl.dataset.state = { won: 'good', lost: 'bad' }[this.end] ?? ''
  }

  newGame() {
    const sizes = this.inputs.map(input => Number(input.value))
    const fits = sizes.map((n, k) => !this.inputs[k].validity.badInput && Number.isInteger(n) && n >= SIZE.min && n <= SIZE.max)
    this.inputs.forEach((input, k) => input.setAttribute('aria-invalid', String(!fits[k])))
    this.errorEl.hidden = fits.every(Boolean)
    if (!this.errorEl.hidden) return
    this.load({ rows: sizes[0], cols: sizes[1] })
    this.save()
  }

  // A long press and a right click both flag. Android also sends `contextmenu`
  // after a long press, and some browsers a click on release: both are ignored.
  bindBoard() {
    const { grid } = this
    const at = e => { const cell = e.target.closest('.mine-cell'); return cell ? Number(cell.dataset.i) : -1 }
    let timer = null
    let from = null
    let held = false
    const cancel = () => clearTimeout(timer)
    grid.addEventListener('pointerdown', e => {
      const i = at(e)
      held = false
      cancel()
      if (i < 0 || e.button) return
      from = [e.clientX, e.clientY]
      timer = setTimeout(() => {
        held = true
        if (this.flag(i)) navigator.vibrate?.(15)
      }, HOLD)
    })
    grid.addEventListener('pointermove', e => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) cancel()
    })
    ;['pointerup', 'pointercancel', 'pointerleave'].forEach(type => grid.addEventListener(type, cancel))
    grid.addEventListener('contextmenu', e => {
      const i = at(e)
      if (i < 0) return
      e.preventDefault()
      cancel()
      if (held) return
      held = e.pointerType === 'touch'
      this.flag(i)
    })
    grid.addEventListener('click', e => {
      const i = at(e)
      if (i < 0 || (held && e.detail)) return
      this.focusOn(i)
      this.cells[i].focus({ preventScroll: true })
      this.open(i)
    })
    grid.addEventListener('keydown', e => {
      const i = at(e)
      if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.startsWith('Arrow')) {
        this.focusOn(moveInGrid(i, e.key, this.rows, this.cols))
        this.cells[this.current].focus()
      } else if (e.key.toLowerCase() === 'f') this.flag(i)
      else return
      e.preventDefault()
    })
  }

  focusOn(i) {
    this.cells[this.current].tabIndex = -1
    this.cells[i].tabIndex = 0
    this.current = i
  }

  main() {
    this.bindBoard()
    this.form.addEventListener('submit', e => {
      e.preventDefault()
      this.newGame()
    })
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return
      if (e.key.toLowerCase() === 'n') this.newGame()
    })
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save() })
    window.addEventListener('pagehide', () => this.save())
    window.addEventListener('langchanged', () => {
      this.cells.forEach((_, i) => this.paint(i))
      this.renderStats()
      this.renderStatus()
    })
    if (!this.restore()) {
      const [rows, cols] = this.defaultSize()
      this.load({ rows, cols })
    }
  }
}

export default Minesweeper
