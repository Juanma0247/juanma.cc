import ExtText from '/js/core/ExtText.js'

const t = (key, fallback) =>
  typeof window !== 'undefined' && window.i18nGet ? window.i18nGet(`pd.hillCipher.${key}`, fallback) : fallback

const MIN_KEY = 4
const TYPING_PAUSE = 200

const isSpace = ch => !ch.trim()
const gcd = (a, b) => (b ? gcd(b, a % b) : a)
const toRows = (cells, size) => Array.from({ length: size }, (_, i) => cells.slice(i * size, (i + 1) * size))

const primeFactors = n => {
  const primes = []
  for (let p = 2; n > 1; p++) {
    if (n % p) continue
    primes.push(p)
    while (n % p === 0) n /= p
  }
  return primes
}

const modInverse = (value, mod) => {
  for (let x = 1; x < mod; x++) if ((value * x) % mod === 1) return x
  return 0
}

// Fraction-free Gauss-Jordan on BigInt: exact for any key size. The inverse is
// adjugate / det, so there is no adjugate to return when det is 0.
const invert = mat => {
  const n = mat.length
  const m = mat.map((row, i) => [...row.map(BigInt), ...row.map((_, j) => BigInt(i === j))])
  let sign = 1n, prev = 1n
  for (let k = 0; k < n; k++) {
    const pivot = m.findIndex((row, i) => i >= k && row[k] !== 0n)
    if (pivot < 0) return { det: 0n, adjugate: null }
    if (pivot !== k) {
      [m[k], m[pivot]] = [m[pivot], m[k]]
      sign = -sign
    }
    for (let i = 0; i < n; i++) {
      if (i === k) continue
      const factor = m[i][k]
      m[i] = m[i].map((v, j) => (v * m[k][k] - factor * m[k][j]) / prev)
    }
    prev = m[k][k]
  }
  return { det: sign * prev, adjugate: m.map(row => row.slice(n).map(v => sign * v)) }
}

// Reduced row echelon form modulo a prime.
const reduce = (mat, p) => {
  const rows = mat.map(row => row.map(v => v % p))
  const pivots = []
  for (let col = 0; col < rows.length; col++) {
    const r = pivots.length
    const pivot = rows.findIndex((row, i) => i >= r && row[col])
    if (pivot < 0) continue
    ;[rows[r], rows[pivot]] = [rows[pivot], rows[r]]
    const inverse = modInverse(rows[r][col], p)
    rows[r] = rows[r].map(v => (v * inverse) % p)
    for (let i = 0; i < rows.length; i++) {
      const factor = rows[i][col]
      if (i !== r && factor) rows[i] = rows[i].map((v, j) => (v + (p - factor) * rows[r][j]) % p)
    }
    pivots.push(col)
  }
  return { rows, pivots }
}

export const analyzeKey = (key, chars) => {
  const mod = chars.length
  const size = Math.floor(Math.sqrt(key.length))
  const mat = toRows(key.slice(0, size * size).map(ch => chars.indexOf(ch)), size)
  const { det, adjugate } = invert(mat)
  const reduceMod = v => Number(((v % BigInt(mod)) + BigInt(mod)) % BigInt(mod))
  const detMod = reduceMod(det)
  const detInverse = modInverse(detMod, mod)
  const inverse = detInverse ? adjugate.map(row => row.map(v => (reduceMod(v) * detInverse) % mod)) : null
  return { mod, size, mat, det, detMod, adjugate, inverse }
}

// Splits the text in blocks (padded with the last symbol of the alphabet) and
// multiplies each one by the matrix.
export const transform = (mat, values, mod) => {
  const products = []
  for (let i = 0; i < values.length; i += mat.length) {
    const block = values.slice(i, i + mat.length)
    while (block.length < mat.length) block.push(mod - 1)
    const raw = mat.map(row => row.reduce((sum, v, j) => sum + v * block[j], 0))
    products.push({ block, raw, out: raw.map(v => v % mod) })
  }
  return products
}

// How little a matrix row encrypts: 2 copies a symbol as is, 1 only moves it
// (or needs a space in the key), 0 changes it.
const weakness = (row, i, symbol) => {
  const moves = row.reduce((sum, v) => sum + v, 0) === 1
  if (moves && row[i]) return 2
  return moves || isSpace(symbol) ? 1 : 0
}

// Fewest characters to change so the key gets an inverse. The matrix has one
// exactly when its rank is full modulo every prime factor of the alphabet size,
// and changing one entry can always raise that rank by one, so the loop ends.
// Ties go to the key that hides the text best (never the identity matrix if it
// can be avoided), then to the closest symbol and the end of the key.
export const suggestKey = ({ mat, mod, size }, key, chars) => {
  const primes = primeFactors(mod)
  const ranks = cells => primes.map(p => reduce(toRows(cells, size), p).pivots.length)
  const total = list => list.reduce((sum, r) => sum + r, 0)
  const original = mat.flat()
  let cells = original
  let current = ranks(cells)
  while (total(current) < size * primes.length) {
    const goal = total(current) + current.filter(r => r < size).length
    let best = null
    search: for (const level of [0, 1, 2])
      for (let step = 1; step < mod; step++)
        for (let pos = cells.length - 1; pos >= 0; pos--)
          for (const value of [cells[pos] + step, cells[pos] - step]) {
            if (value < 0 || value >= mod) continue
            const next = cells.slice()
            next[pos] = value
            const row = Math.floor(pos / size)
            if (weakness(next.slice(row * size, (row + 1) * size), row, chars[value]) !== level) continue
            const score = total(ranks(next))
            if (score > (best ? best.score : total(current))) best = { score, next }
            if (score === goal) break search
          }
    cells = best.next
    current = ranks(cells)
  }
  return {
    key: [...cells.map(v => chars[v]), ...key.slice(cells.length)],
    changed: cells.flatMap((v, i) => (v === original[i] ? [] : [i])),
  }
}

// Another block that a key without inverse turns into the same cipher block:
// adding a kernel vector of the matrix does not change the product.
export const twinBlock = ({ mat, mod, size }, block, chars) => {
  const p = primeFactors(mod).find(prime => reduce(mat, prime).pivots.length < size)
  const { rows, pivots } = reduce(mat, p)
  const free = mat.findIndex((_, col) => !pivots.includes(col))
  const kernel = new Array(size).fill(0)
  kernel[free] = 1
  pivots.forEach((col, row) => { kernel[col] = (p - rows[row][free]) % p })
  const twins = Array.from({ length: p - 1 }, (_, k) =>
    block.map((v, i) => (v + (k + 1) * (mod / p) * kernel[i]) % mod))
  return twins.find(twin => !twin.some(v => isSpace(chars[v]))) || twins[0]
}

const NEW_LINE = '\\\\[.6em]'
const TEX_CHARS = { '\\': '\\textbackslash', '^': '\\textasciicircum', '~': '\\textasciitilde' }
const texChar = ch => {
  if (/^[a-z0-9]$/i.test(ch)) return ch
  if (isSpace(ch)) return `\\text{\\scriptsize ${t('space', 'space')}}`
  return `\\text{${TEX_CHARS[ch] || (/[#$%&_{}]/.test(ch) ? `\\${ch}` : ch)}}`
}
const texMatrix = (rows, type = 'bmatrix') => `\\begin{${type}}${rows.map(row => row.join('&')).join('\\\\')}\\end{${type}}`
const texColumn = values => texMatrix(values.map(v => [v]))

const texFraction = (num, den) => {
  const abs = v => (v < 0n ? -v : v)
  const divisor = gcd(abs(num), abs(den))
  const [n, d] = [abs(num) / divisor, abs(den) / divisor]
  const sign = num !== 0n && (num < 0n) !== (den < 0n) ? '-' : ''
  return d === 1n ? `${sign}${n}` : `${sign}\\frac{${n}}{${d}}`
}

const texTable = (chars, columns) => {
  const rows = []
  for (let i = 0; i < chars.length; i += columns) {
    const part = chars.slice(i, i + columns)
    rows.push(`${part.map(texChar).join('&')}\\\\${part.map((_, j) => i + j).join('&')}`)
  }
  return `\\begin{array}{${'c'.repeat(columns)}}${rows.join('\\\\[.5em]')}\\end{array}`
}

const texProducts = (mat, products, mod) => products.map(({ block, raw, out }) =>
  `${texMatrix(mat)} \\times ${texColumn(block)} = ${texColumn(raw.map(v => `${v}\\,\\, mod(${mod})`))} = ${texColumn(out)}`,
).join(NEW_LINE)

const texInverse = ({ mat, det, adjugate, inverse, mod }) => {
  const fractions = adjugate.map(row => row.map(v => `${texFraction(v, det)}\\,\\, mod(${mod})`))
  return [
    `= ${texMatrix(mat)}^{-1}`,
    `= \\begin{bmatrix}${fractions.map(row => row.join('&')).join('\\\\[.5em]')}\\end{bmatrix}`,
    `= ${texMatrix(inverse)}`,
  ].join(NEW_LINE)
}

class HillCipher {
  constructor() {
    const el = id => document.getElementById(id)
    this.root = el('p1Root')
    this.alphabetInput = el('p1i1')
    this.keyInput = el('p1i2')
    this.textInput = el('p1i3')
    this.result = el('p1r1')
    this.keyHint = el('p1KeyHint')
    this.textHint = el('p1TextHint')
    this.notice = el('p1Notice')
    this.why = el('p1Why')
    this.suggestText = el('p1SuggestText')
    this.suggestKey = el('p1SuggestKey')
    this.useKey = el('p1UseKey')
    this.reuse = el('p1Reuse')
    this.more = el('p1More')
    this.modes = [...el('p1Mode').querySelectorAll('[data-value]')]
    this.tabs = ['Introduction', 'Instructions', 'Process'].map(name => ({ tab: el(`p1${name}`), panel: el(`p1Cont${name}`) }))
    this.process = el('p1ContProcess')
  }

  get decrypting() { return this.root.dataset.mode === 'decrypt' }

  setMode(mode) {
    this.root.dataset.mode = mode
    this.modes.forEach(button => {
      const active = button.dataset.value === mode
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-pressed', active)
    })
    this.main()
  }

  starter() {
    this.alphabetInput.value = 'abcdefghijklmnopqrstuvwxyz1234567890 '
    this.keyInput.value = '2024'
    this.textInput.value = ''
    for (const input of [this.alphabetInput, this.keyInput, this.textInput])
      input.addEventListener('input', () => this.main(TYPING_PAUSE))
    this.modes.forEach(button => button.addEventListener('click', () => this.setMode(button.dataset.value)))
    this.useKey.addEventListener('click', () => {
      this.keyInput.value = this.suggestion.key.join('')
      this.main()
    })
    this.reuse.addEventListener('click', () => {
      this.textInput.value = this.result.value
      this.setMode('decrypt')
    })
    this.tabs.forEach(({ tab }) => tab.addEventListener('click', () => {
      this.tabs.forEach(other => {
        other.tab.classList.toggle('p1OptionActive', other.tab === tab)
        other.panel.hidden = other.tab !== tab
      })
      this.renderProcess()
    }))
    window.addEventListener('langchanged', () => this.main())
  }

  // Replaces the {placeholders} of a translated text. Symbols typed by the user
  // go in <code> elements, never as HTML.
  fill(el, text, values = {}) {
    el.replaceChildren(...text.split(/\{(\w+)\}/).flatMap((part, i) => (i % 2 ? values[part] : part)))
  }

  code(symbols, changed = []) {
    const el = document.createElement('code')
    el.className = 'p1Code'
    symbols.forEach((ch, i) => {
      if (!changed.includes(i)) return el.append(ch)
      const mark = document.createElement('mark')
      mark.textContent = ch
      el.append(mark)
    })
    return el
  }

  showHints(el, outside, notes) {
    const lines = notes.filter(Boolean).map(note => {
      const line = document.createElement('span')
      line.textContent = note
      return line
    })
    if (outside.length) {
      const line = document.createElement('span')
      const symbols = outside.slice(0, 10).map(ch => (isSpace(ch) ? t('space', 'space') : this.code([ch])))
      this.fill(line, t('outside', 'Not in your alphabet, so left out: {symbols}'), {
        symbols: [...symbols.flatMap((s, i) => (i ? [' ', s] : [s])), outside.length > 10 ? ' …' : ''],
      })
      lines.unshift(line)
    }
    el.replaceChildren(...lines)
    el.hidden = !lines.length
  }

  showNotice(info, key, values, chars) {
    const { mod, size, det, detMod } = info
    const lang = document.documentElement.lang || 'es'
    const letters = Array.from({ length: size }, (_, i) => i % mod)
    const own = values.slice(0, size)
    const useOwn = !this.decrypting && own.length === size && !own.some(v => isSpace(chars[v]))
    const block = useOwn ? own : letters
    const toCode = list => this.code(list.map(v => chars[v]))
    const reason = det
      ? t('whyShared', 'The matrix of this key has no inverse modulo {size}, which is the number of symbols in your alphabet. To have one, its determinant ({det}) and {size} must not share any divisor other than 1, and both can be divided by {divisor}.')
      : t('whyZero', 'The matrix of this key has no inverse because its determinant is 0.')
    const result = t('whyNot', 'Without an inverse the encryption cannot continue, because nobody could decrypt the result: {a} and {b}, for example, would be encrypted the same way, and there would be no way to tell which one was the message.')
    this.fill(this.why, `${reason} ${result}`, {
      det: det.toLocaleString(lang),
      size: String(mod),
      divisor: String(gcd(detMod, mod)),
      a: toCode(block),
      b: toCode(twinBlock(info, block, chars)),
    })
    this.suggestion = suggestKey(info, key, chars)
    const { changed } = this.suggestion
    this.suggestText.textContent = changed.length === 1
      ? t('suggestOne', 'Change a single character and it works:')
      : t('suggestMany', 'Change {count} characters and it works:').replace('{count}', changed.length)
    this.suggestKey.replaceChildren(this.code(this.suggestion.key, changed))
  }

  main(delay = 0) {
    const chars = [...new Set(this.alphabetInput.value)]
    const split = input => {
      const symbols = [...input.value]
      return [symbols.filter(ch => chars.includes(ch)), [...new Set(symbols.filter(ch => !chars.includes(ch)))]]
    }
    const [key, keyOutside] = split(this.keyInput)
    const [text, textOutside] = split(this.textInput)
    const values = text.map(ch => chars.indexOf(ch))
    const info = key.length >= MIN_KEY && chars.length > 1 ? analyzeKey(key, chars) : null
    const inverse = info && info.inverse
    const products = inverse ? transform(this.decrypting ? inverse : info.mat, values, info.mod) : []

    this.result.value = products.flatMap(({ out }) => out.map(v => chars[v])).join('')
    this.reuse.hidden = !products.length
    this.notice.hidden = !info || !!inverse
    if (!this.notice.hidden) this.showNotice(info, key, values, chars)

    this.showHints(this.keyHint, keyOutside, [
      key.length < MIN_KEY && t('shortKey', 'The key needs at least 4 characters.'),
    ])
    this.showHints(this.textHint, textOutside, [
      inverse && this.decrypting && text.length % info.size !== 0 &&
        t('incomplete', 'The length of a text encrypted with this key is a multiple of {size}. This one is missing characters, so the end may come out wrong.').replace('{size}', info.size),
    ])

    this.state = { chars, key, info, products }
    clearTimeout(this.pending)
    this.pending = setTimeout(() => this.renderProcess(), delay)
  }

  // The steps take long to typeset: they are only drawn while visible, once the
  // typing pauses, and with fewer blocks the bigger the matrix.
  renderProcess() {
    if (this.process.hidden) return
    const { chars, key, info, products } = this.state
    const step = (id, tex) => {
      const el = document.getElementById(id)
      el.closest('.p1Step').hidden = !tex
      if (tex) ExtText.tex(tex, el)
    }
    const inverse = info && info.inverse
    const columns = Math.min(10, chars.length, Math.max(3, Math.floor((this.process.clientWidth - 40) / 48)))
    const shown = products.slice(0, info ? Math.max(2, Math.floor(24 / info.size)) : 0)
    const back = this.decrypting || !inverse ? shown : transform(inverse, shown.flatMap(({ out }) => out), info.mod)
    const letters = info && toRows(key.slice(0, info.size ** 2).map(texChar), info.size)
    const congruence = info && info.det !== BigInt(info.detMod) ? ` \\equiv ${info.detMod} \\pmod{${info.mod}}` : ''

    step('p1Table', info && texTable(chars, columns))
    step('p1KeyMatrix', info && `${texMatrix(letters, 'matrix')} = ${texMatrix(info.mat)}${NEW_LINE}\\det(MC) = ${info.det}${congruence}`)
    step('p1Blocks', shown.map(({ block }) => texColumn(block)).join(', \\,'))
    step('p1Products', !this.decrypting && shown.length && texProducts(info.mat, shown, info.mod))
    step('p1Inverse', inverse && texInverse(info))
    step('p1InverseProducts', shown.length && texProducts(inverse, back, info.mod))
    this.more.hidden = products.length === shown.length
    this.more.textContent = t('moreBlocks', 'These are the first {shown} blocks of {total}. The rest are calculated the same way.')
      .replace('{shown}', shown.length).replace('{total}', products.length)
  }
}

export default HillCipher
