const NUMBER = /-?(?:\d+(?:\.\d+)?|\.\d+)/g
const STARTING = /^[\s,;/+.\-]*$/

// The game divides or multiplies X and Z by 8 and rounds down; Y stays the same.
export const convert = text => {
  const source = text.replaceAll('\u2212', '-')
  const numbers = (source.match(NUMBER) ?? []).map(Number)
  const scale = factor =>
    numbers.map((n, i) => Math.floor(numbers.length === 3 && i === 1 ? n : n * factor)).join(' ')
  const valid = numbers.length ? numbers.length <= 3 : STARTING.test(source)
  return valid ? { valid, toNether: scale(1 / 8), toOverworld: scale(8) } : { valid, toNether: '', toOverworld: '' }
}

class MinecraftCoords {
  constructor() {
    this.i1 = document.getElementById('h2i1')
    this.r1 = document.getElementById('h2r1')
    this.r2 = document.getElementById('h2r2')
    this.b1 = document.getElementById('h2b1')
    this.b2 = document.getElementById('h2b2')
    this.error = document.getElementById('h2e1')
  }

  update() {
    const { valid, toNether, toOverworld } = convert(this.i1.value)
    this.r1.value = toNether
    this.r2.value = toOverworld
    this.b1.disabled = this.b2.disabled = !toNether
    this.error.hidden = valid
    this.i1.setAttribute('aria-invalid', String(!valid))
  }

  main() {
    this.i1.addEventListener('input', () => this.update())
    this.b1.addEventListener('click', () => navigator.clipboard.writeText(this.r1.value))
    this.b2.addEventListener('click', () => navigator.clipboard.writeText(this.r2.value))
    this.update()
  }
}

export default MinecraftCoords
