export const MAX_LENGTH = 1_000_000

// Characters as people see them: an accented letter, an emoji or a flag is one.
// Plain Latin text (most of it) needs no segmentation, which is much slower.
const LATIN = /^[ -\u00ff]*$/
const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const toChars = text => {
  if (LATIN.test(text)) return text.split('')
  return segmenter ? Array.from(segmenter.segment(text), s => s.segment) : [...text]
}

// Applies the changes in the order of the fields. `length` counts what the
// result would have, even when it is too long to be built.
export const transform = (text, { find = '', replace = '', before = '', after = '', start = '', end = '', times = 1, parts = 1 } = {}) => {
  const chars = toChars(find ? text.split(find).join(replace) : text)
  const wrap = [toChars(before), toChars(after)]
  const unit = [...toChars(start), ...chars.flatMap(ch => [...wrap[0], ch, ...wrap[1]]), ...toChars(end)]
  const length = Math.floor((unit.length * times) / parts)
  if (length > MAX_LENGTH) return { length, result: null }
  const whole = unit.length ? Math.floor(length / unit.length) : 0
  return { length, result: unit.join('').repeat(whole) + unit.slice(0, length - whole * unit.length).join('') }
}

class StringTool {
  constructor() {
    const el = id => document.getElementById(id)
    this.text = el('h1i1')
    this.fields = { find: el('h1i8'), replace: el('h1i9'), before: el('h1i4'), after: el('h1i5'), start: el('h1i2'), end: el('h1i3') }
    this.numbers = { times: el('h1i6'), parts: el('h1i7') }
    this.errors = { times: el('h1e1'), parts: el('h1e2'), length: el('h1e3') }
    this.result = el('h1ta1')
    this.count = el('h1p1')
  }

  // An empty field means "leave it as it is", so it counts as 1.
  readNumber(name) {
    const input = this.numbers[name]
    const value = input.value === '' ? 1 : Number(input.value)
    const valid = !input.validity.badInput && Number.isInteger(value) && value > 0
    this.errors[name].hidden = valid
    input.setAttribute('aria-invalid', String(!valid))
    return valid ? value : null
  }

  update() {
    const options = Object.fromEntries(Object.entries(this.fields).map(([name, input]) => [name, input.value]))
    const times = this.readNumber('times')
    const parts = this.readNumber('parts')
    const { result, length } = times && parts
      ? transform(this.text.value, { ...options, times, parts })
      : { result: '', length: 0 }
    this.errors.length.hidden = result !== null
    this.result.value = result ?? ''
    this.showCount(toChars(this.text.value).length, result === null ? 0 : length)
  }

  showCount(n, m) {
    const lang = window.__lang || 'es'
    const [key, fallback] = n === 1
      ? ['countOne', 'Your text: 1 character. Result: {m}.']
      : ['count', 'Your text: {n} characters. Result: {m}.']
    this.count.textContent = window.i18nGet(`tools.stringTool.${key}`, fallback)
      .replace('{n}', n.toLocaleString(lang))
      .replace('{m}', m.toLocaleString(lang))
  }

  main() {
    const inputs = [this.text, ...Object.values(this.fields), ...Object.values(this.numbers)]
    inputs.forEach(input => input.addEventListener('input', () => this.update()))
    window.addEventListener('langchanged', () => this.update())
    this.update()
  }
}

export default StringTool
