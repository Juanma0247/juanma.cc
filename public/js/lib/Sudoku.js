import { texts, fill, formatTime, moveInGrid, store, Clock } from '/js/core/games.js'

const t = texts('sudoku')
const range = n => [...Array(n).keys()]

// Candidates are bit masks: digit d is bit d - 1.
const ALL = 511
const bit = digit => 1 << (digit - 1)
const digitsIn = mask => range(9).map(k => k + 1).filter(d => mask & bit(d))
const SIZE = range(512).map(mask => digitsIn(mask).length)

const row = i => Math.floor(i / 9)
const col = i => i % 9
const box = i => Math.floor(i / 27) * 3 + Math.floor(col(i) / 3)

// 0 to 8 are the rows, 9 to 17 the columns and 18 to 26 the boxes.
const UNITS = range(27).map(u => range(81).filter(i => [row(i), col(i) + 9, box(i) + 18].includes(u)))
const PEERS = range(81).map(i => range(81).filter(k => k !== i && (row(k) === row(i) || col(k) === col(i) || box(k) === box(i))))

// Every place where a box and a line meet: the 3 cells they share and the rest of each.
const CROSSINGS = UNITS.slice(18).flatMap(b => UNITS.slice(0, 18).filter(l => l.some(i => b.includes(i))).map(l => ({
  shared: l.filter(i => b.includes(i)),
  boxRest: b.filter(i => !l.includes(i)),
  lineRest: l.filter(i => !b.includes(i)),
})))

// Fewer clues make a longer game. Only the hard level needs `deep` steps: ruling
// options out before any number can be placed.
export const LEVELS = {
  easy: { clues: 40 },
  medium: { clues: 30 },
  hard: { clues: 22, deep: true },
}

const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

const candidates = grid => grid.map((v, i) => (v ? 0 : PEERS[i].reduce((mask, k) => (grid[k] ? mask & ~bit(grid[k]) : mask), ALL)))
const union = (cand, cells) => cells.reduce((mask, i) => mask | cand[i], 0)

// Solves by trial and error, always on the cell with the fewest options. It stops
// at `limit` solutions, so a limit of 2 tells whether the solution is unique.
export const solve = (grid, { limit = 1, random = false } = {}) => {
  const cells = [...grid]
  const used = Array(27).fill(0)
  const mark = (i, digit) => [row(i), col(i) + 9, box(i) + 18].forEach(u => { used[u] ^= bit(digit) })
  cells.forEach((v, i) => { if (v) mark(i, v) })
  let count = 0
  let solution = null
  const step = () => {
    let cell = -1
    let options = 0
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue
      const free = ALL & ~(used[row(i)] | used[col(i) + 9] | used[box(i) + 18])
      if (cell < 0 || SIZE[free] < SIZE[options]) {
        cell = i
        options = free
        if (SIZE[free] < 2) break
      }
    }
    if (cell < 0) {
      count++
      solution ??= [...cells]
      return
    }
    const digits = digitsIn(options)
    for (const digit of random ? shuffle(digits) : digits) {
      cells[cell] = digit
      mark(cell, digit)
      step()
      mark(cell, digit)
      cells[cell] = 0
      if (count >= limit) return
    }
  }
  step()
  return { count, solution }
}

// The easiest number to place, in the order a person would look for it: the only
// spot left in a box, a row or a column, or the only digit that fits in a cell.
const findSingle = cand => {
  for (const [reason, first] of [['box', 18], ['row', 0], ['col', 9]]) {
    for (let u = first; u < first + 9; u++) {
      let once = 0
      let twice = 0
      for (const i of UNITS[u]) {
        twice |= once & cand[i]
        once |= cand[i]
      }
      const only = once & ~twice
      if (only) {
        const [digit] = digitsIn(only)
        return { cell: UNITS[u].find(i => cand[i] & bit(digit)), digit, reason }
      }
    }
  }
  const cell = cand.findIndex(mask => SIZE[mask] === 1)
  return cell < 0 ? null : { cell, digit: digitsIn(cand[cell])[0], reason: 'cell' }
}

// Removes options that cannot be right, without placing any number.
const ruleOut = cand => {
  let changed = false
  const drop = (cells, mask, ...keep) => {
    for (const i of cells) {
      if (!(cand[i] & mask) || keep.includes(i)) continue
      cand[i] &= ~mask
      changed = true
    }
  }
  // A digit that a box only allows on one line leaves the rest of that line, and vice versa.
  for (const { shared, boxRest, lineRest } of CROSSINGS) {
    const both = union(cand, shared)
    if (!both) continue
    const inBox = union(cand, boxRest)
    const inLine = union(cand, lineRest)
    drop(lineRest, both & ~inBox)
    drop(boxRest, both & ~inLine)
  }
  if (changed) return true
  for (const unit of UNITS) {
    // Two cells with the same two options, or three with the same three, keep them.
    const short = unit.filter(i => cand[i] && SIZE[cand[i]] < 4)
    for (let x = 0; x < short.length; x++) {
      for (let y = x + 1; y < short.length; y++) {
        const two = cand[short[x]] | cand[short[y]]
        if (SIZE[two] === 2) drop(unit, two, short[x], short[y])
        else if (SIZE[two] === 3) {
          for (let z = y + 1; z < short.length; z++) {
            if (!(cand[short[z]] & ~two)) drop(unit, two, short[x], short[y], short[z])
          }
        }
      }
    }
    // Two digits with the same two spots leave no room there for others.
    const spots = Array(9).fill(0)
    unit.forEach((i, k) => {
      for (let d = 0; d < 9; d++) if (cand[i] & (1 << d)) spots[d] |= 1 << k
    })
    for (let d = 0; d < 8; d++) {
      if (SIZE[spots[d]] !== 2) continue
      const e = spots.indexOf(spots[d], d + 1)
      if (e > 0) drop(unit.filter((_, k) => spots[d] & (1 << k)), ALL & ~((1 << d) | (1 << e)))
    }
  }
  return changed
}

// The next number logic can place, and why. Null when it cannot place any.
export const nextStep = grid => {
  const cand = candidates(grid)
  for (let deep = false; ; deep = true) {
    const step = findSingle(cand)
    if (step) return deep ? { ...step, reason: 'deep' } : step
    if (!ruleOut(cand)) return null
  }
}

// Places every number that has a single option, going through the board once.
const sweep = (grid, cand) => {
  let placed = 0
  const place = (cell, mask) => {
    grid[cell] = 32 - Math.clz32(mask)
    cand[cell] = 0
    for (const i of PEERS[cell]) cand[i] &= ~mask
    placed++
  }
  for (const unit of UNITS) {
    let once = 0
    let twice = 0
    for (const i of unit) {
      twice |= once & cand[i]
      once |= cand[i]
    }
    for (let only = once & ~twice; only; only &= only - 1) {
      const mask = only & -only
      place(unit.find(i => cand[i] & mask), mask)
    }
  }
  for (let i = 0; i < 81; i++) if (SIZE[cand[i]] === 1) place(i, cand[i])
  return placed
}

// Solves by logic alone. When it works the solution is unique and nobody has to guess.
export const deduce = (grid, allowDeep = true) => {
  const solution = [...grid]
  const cand = candidates(grid)
  let deep = false
  for (let left = grid.filter(v => !v).length; left;) {
    const placed = sweep(solution, cand)
    left -= placed
    if (placed) continue
    if (!allowDeep || !ruleOut(cand)) return null
    deep = true
  }
  return { solution, deep }
}

// Takes numbers away from a full board while logic can still put them back.
export const generate = level => {
  const { clues, deep = false } = LEVELS[level]
  for (;;) {
    const { solution } = solve(Array(81).fill(0), { random: true })
    const puzzle = [...solution]
    let left = 81
    for (const i of shuffle(range(81))) {
      if (left === clues) break
      puzzle[i] = 0
      if (deduce(puzzle, deep)) left--
      else puzzle[i] = solution[i]
    }
    if (deep ? deduce(puzzle).deep : left === clues) return { puzzle, solution }
  }
}

const HINTS = { box: 'hintBox', row: 'hintRow', col: 'hintCol', cell: 'hintCell', deep: 'hintDeep' }
const MESSAGES = {
  start: 'Pick a square, then a number.',
  replaced: 'New board. If you tapped it by accident, Undo brings back the previous one.',
  fixed: 'That number comes with the board.',
  dupRow: '{n} is already in this row.',
  dupCol: '{n} is already in this column.',
  dupBox: '{n} is already in this box.',
  full: 'Some numbers are repeated. They are marked in red.',
  solved: 'Solved in {time}!',
  hintBox: 'In this box, {n} only fits here.',
  hintRow: 'In this row, {n} only fits here.',
  hintCol: 'In this column, {n} only fits here.',
  hintCell: 'Only {n} fits here: the others are already in its row, its column or its box.',
  hintDeep: '{n} goes here. To see why, note down the possible numbers and rule them out.',
  hintWrong: 'This {n} does not go here.',
}
const MAX_UNDO = 300

class Sudoku {
  constructor() {
    const el = id => document.getElementById(id)
    this.root = el('sdkRoot')
    this.board = el('sdkBoard')
    this.cells = [...this.board.children]
    this.pad = el('sdkPad')
    this.statusEl = el('sdkStatus')
    this.timeEl = el('sdkTime')
    this.leftEl = el('sdkLeft')
    this.keys = [...this.root.querySelectorAll('[data-digit]')]
    this.levels = [...this.root.querySelectorAll('[data-level]')]
    this.notesBtn = el('sdkNotes')
    this.eraseBtn = el('sdkErase')
    this.undoBtn = el('sdkUndo')
    this.hintBtn = el('sdkHint')
    this.newBtn = el('sdkNew')
    this.saved = store('sudoku-v1')
    this.clock = new Clock(() => this.renderTime())
    this.previous = null
  }

  get solved() {
    return this.values.every((v, i) => v === this.solution[i])
  }

  get started() {
    return this.values.some((v, i) => v !== this.givens[i]) || this.notes.some(Boolean)
  }

  load({ level, givens, values, notes, seconds }, solution) {
    Object.assign(this, { level, givens, solution, values: [...values], notes: [...notes] })
    this.history = []
    this.selected = -1
    this.marked = -1
    this.noting = false
    this.clock.reset(seconds)
  }

  game() {
    const { level, givens, values, notes } = this
    return { level, givens, values, notes, seconds: this.clock.seconds }
  }

  save() {
    this.saved.write(this.solved ? { level: this.level } : this.game())
  }

  // The board that was being played, unless it was solved or has nothing to continue.
  restore() {
    const game = this.saved.read()
    const list = (v, max) => Array.isArray(v) && v.length === 81 && v.every(n => Number.isInteger(n) && n >= 0 && n <= max)
    if (!game || !LEVELS[game.level] || !list(game.givens, 9) || !list(game.values, 9) || !list(game.notes, ALL)) return game?.level
    const { count, solution } = solve(game.givens, { limit: 2 })
    if (count === 1) this.load({ ...game, seconds: game.seconds || 0 }, solution)
    return game.level
  }

  newGame(level = this.level) {
    this.previous = this.values && this.started && !this.solved ? { game: this.game(), solution: this.solution } : null
    const { puzzle, solution } = generate(level)
    this.load({ level, givens: puzzle, values: puzzle, notes: Array(81).fill(0), seconds: 0 }, solution)
    this.say(this.previous ? 'replaced' : 'start')
    this.save()
    this.render()
  }

  say(key, vars = {}) {
    this.message = [key, vars]
    this.renderStatus()
  }

  select(i) {
    this.selected = i
    this.marked = -1
    if (!this.solved) this.clock.start()
    if (this.message?.[0] !== 'replaced') this.message = null
    this.render()
  }

  change(edit) {
    this.history.push({ values: [...this.values], notes: [...this.notes] })
    if (this.history.length > MAX_UNDO) this.history.shift()
    this.previous = null
    this.marked = -1
    this.message = null
    edit()
    this.clock.start()
  }

  canEdit() {
    if (this.solved) return false
    if (this.selected < 0) this.say('start')
    else if (this.givens[this.selected]) this.say('fixed')
    else return true
    return false
  }

  enter(digit) {
    if (!this.canEdit()) return
    const i = this.selected
    if (this.noting) {
      this.change(() => {
        this.values[i] = 0
        this.notes[i] ^= bit(digit)
      })
    } else if (this.values[i] === digit) {
      this.erase()
      return
    } else {
      this.change(() => {
        this.values[i] = digit
        this.notes[i] = 0
        PEERS[i].forEach(k => { this.notes[k] &= ~bit(digit) })
      })
      this.check(i, digit)
    }
    this.save()
    this.render()
  }

  check(i, digit) {
    if (this.solved) {
      this.clock.stop()
      this.history = []
      this.say('solved', { time: formatTime(this.clock.seconds) })
      return
    }
    const twin = PEERS[i].filter(k => this.values[k] === digit)
    if (twin.length) {
      const where = twin.some(k => row(k) === row(i)) ? 'dupRow' : twin.some(k => col(k) === col(i)) ? 'dupCol' : 'dupBox'
      this.say(where, { n: digit })
    } else if (!this.values.includes(0)) this.say('full')
  }

  erase() {
    if (!this.canEdit()) return
    const i = this.selected
    if (!this.values[i] && !this.notes[i]) return
    this.change(() => {
      this.values[i] = 0
      this.notes[i] = 0
    })
    this.save()
    this.render()
  }

  undo() {
    if (this.history.length) {
      Object.assign(this, this.history.pop())
      this.marked = -1
      this.message = null
    } else if (this.previous) {
      const { game, solution } = this.previous
      this.previous = null
      this.load(game, solution)
      this.message = null
    } else return
    this.save()
    this.render()
  }

  hint() {
    if (this.solved) return
    const wrong = this.values.findIndex((v, i) => v && v !== this.solution[i])
    if (wrong >= 0) {
      this.select(wrong)
      this.say('hintWrong', { n: this.values[wrong] })
    } else {
      const { cell, digit, reason } = nextStep(this.values)
      this.select(cell)
      this.say(HINTS[reason], { n: digit })
    }
    this.marked = this.selected
    this.render()
    this.cells[this.selected].focus({ preventScroll: true })
  }

  toggleNotes() {
    this.noting = !this.noting
    this.render()
  }

  label(i) {
    const { values, givens, notes } = this
    const place = fill(t('cell', 'Row {r}, column {c}'), { r: row(i) + 1, c: col(i) + 1 })
    if (givens[i]) return `${place}: ${givens[i]}, ${t('given', 'from the board')}`
    if (values[i]) return `${place}: ${values[i]}`
    if (notes[i]) return `${place}: ${t('notes', 'Notes').toLowerCase()} ${digitsIn(notes[i]).join(' ')}`
    return `${place}: ${t('empty', 'empty')}`
  }

  render() {
    const { values, givens, notes, selected } = this
    const digit = selected < 0 ? 0 : values[selected]
    const near = new Set(selected < 0 ? [] : PEERS[selected])
    const solved = this.solved
    this.cells.forEach((cell, i) => {
      const v = values[i]
      const content = v ? String(v) : `n${notes[i]}`
      if (cell.dataset.v !== content) {
        cell.dataset.v = content
        cell.innerHTML = v || (notes[i] ? `<span class="sdk-marks">${digitsIn(notes[i]).map(d => `<i style="grid-area:${Math.ceil(d / 3)}/${((d - 1) % 3) + 1}">${d}</i>`).join('')}</span>` : '')
      }
      const is = {
        given: givens[i],
        near: near.has(i),
        same: digit && v === digit && i !== selected,
        selected: i === selected,
        repeated: v && !solved && PEERS[i].some(k => values[k] === v),
        hint: i === this.marked,
      }
      cell.className = Object.keys(is).reduce((names, k) => (is[k] ? `${names} is-${k}` : names), 'sdk-cell')
      cell.tabIndex = i === Math.max(selected, 0) ? 0 : -1
      cell.setAttribute('aria-label', this.label(i))
      cell.setAttribute('aria-pressed', String(i === selected))
    })
    this.root.classList.toggle('is-solved', solved)
    this.root.classList.toggle('is-noting', this.noting)
    this.keys.forEach(key => {
      const n = Number(key.dataset.digit)
      key.disabled = solved || values.filter(v => v === n).length >= 9
    })
    this.levels.forEach(btn => {
      const active = btn.dataset.level === this.level
      btn.classList.toggle('is-active', active)
      btn.setAttribute('aria-pressed', String(active))
    })
    this.notesBtn.setAttribute('aria-pressed', String(this.noting))
    this.notesBtn.disabled = solved
    this.hintBtn.disabled = solved
    this.eraseBtn.disabled = solved || selected < 0 || Boolean(givens[selected]) || (!values[selected] && !notes[selected])
    this.undoBtn.disabled = !this.history.length && !this.previous
    this.newBtn.classList.toggle('is-solid', solved)
    this.leftEl.textContent = `${t('left', 'Left')}: ${values.filter(v => !v).length}`
    this.renderTime()
    this.renderStatus()
  }

  renderTime() {
    this.timeEl.textContent = `${t('time', 'Time')}: ${formatTime(this.clock.seconds)}`
  }

  renderStatus() {
    const [key, vars] = this.message ?? []
    this.statusEl.textContent = key ? fill(t(key, MESSAGES[key]), vars) : ''
    this.statusEl.dataset.state = !key ? '' : key === 'solved' ? 'good' : /^dup|full|Wrong/.test(key) ? 'bad' : ''
  }

  bindEvents() {
    this.board.addEventListener('click', e => {
      const cell = e.target.closest('.sdk-cell')
      if (!cell) return
      this.select(this.cells.indexOf(cell))
      cell.focus({ preventScroll: true })
    })
    // Clicking the pad leaves the focus on the board, so the arrows keep working.
    this.pad.addEventListener('mousedown', e => e.preventDefault())
    this.board.addEventListener('keydown', e => {
      const i = this.cells.indexOf(e.target.closest('.sdk-cell'))
      if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.startsWith('Arrow')) {
        const next = moveInGrid(i, e.key, 9, 9)
        this.select(next)
        this.cells[next].focus()
      } else if (e.key === ' ') this.toggleNotes()
      else return
      e.preventDefault()
    })
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (/^[1-9]$/.test(key)) this.enter(Number(key))
      else if (['backspace', 'delete', '0'].includes(key)) this.erase()
      else if (key === 'u') this.undo()
      else if (key === 'h') this.hint()
    })
    this.keys.forEach(key => key.addEventListener('click', () => this.enter(Number(key.dataset.digit))))
    this.levels.forEach(btn => btn.addEventListener('click', () => {
      if (btn.dataset.level !== this.level) this.newGame(btn.dataset.level)
    }))
    this.notesBtn.addEventListener('click', () => this.toggleNotes())
    this.eraseBtn.addEventListener('click', () => this.erase())
    this.undoBtn.addEventListener('click', () => this.undo())
    this.hintBtn.addEventListener('click', () => this.hint())
    this.newBtn.addEventListener('click', () => this.newGame())
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save() })
    window.addEventListener('pagehide', () => this.save())
    window.addEventListener('langchanged', () => this.render())
  }

  main() {
    this.message = ['start', {}]
    const level = this.restore() ?? 'easy'
    this.bindEvents()
    if (this.values) this.render()
    else this.newGame(LEVELS[level] ? level : 'easy')
  }
}

export default Sudoku
