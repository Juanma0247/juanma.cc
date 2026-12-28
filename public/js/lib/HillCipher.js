import ExtText from '/js/core/ExtText.js'

const t = (key, fallback) =>
  typeof window !== 'undefined' && window.i18nGet ? window.i18nGet(`pd.hillCipher.${key}`, fallback) : fallback

class HillCipher {
  constructor() {
    this.i1  = document.getElementById('p1i1')
    this.i2  = document.getElementById('p1i2')
    this.i3  = document.getElementById('p1i3')
    this.r1  = document.getElementById('p1r1')
    this.r2  = document.getElementById('p1r2')
    this.e1  = document.getElementById('p1e1')
  }

  multiplicarMatrices(mA, mB) {
    try {
      if (mA[0].length !== mB.length) return 0
      const filas = mA.length, cols = mB[0].length
      const res = Array.from({ length: filas }, () => new Array(cols).fill(0))
      for (let i = 0; i < filas; i++)
        for (let j = 0; j < cols; j++)
          for (let k = 0; k < filas; k++)
            res[i][j] += mA[i][k] * mB[k][j]
      return res
    } catch { return 0 }
  }

  multiplicarMCporMatrices(mc, matrices) {
    return matrices.map(m => this.multiplicarMatrices(mc, m))
  }

  crearMatrizMC(chars, text, size, rows) {
    try {
      const all = Array.from({ length: size }, (_, i) => chars.indexOf(text[i]))
      const mat = []
      for (let i = 0; i < all.length; i += rows) mat.push(all.slice(i, i + rows))
      return mat
    } catch { return 0 }
  }

  crearMatrices(chars, text, size, rows) {
    try {
      const all = Array.from({ length: size }, (_, i) => chars.indexOf(text[i]))
      const mat = []
      for (let i = 0; i < all.length; i += rows) {
        const sub = all.slice(i, i + rows).map(v => [v])
        mat.push(sub)
      }
      const last = mat[mat.length - 1]
      while (last.length < rows) last.push([chars.length - 1])
      return mat
    } catch { return 0 }
  }

  modularMatrices(matrices, mod) {
    return matrices.map(m =>
      m.map(row => row.map(v => v % mod))
    )
  }

  matricesAMensaje(matrices, chars) {
    let res = ''
    for (const m of matrices)
      for (const row of m)
        for (const v of row) res += chars[v]
    return res
  }

  // Bareiss elimination on BigInt: exact for any size, unlike Sarrus or floats.
  determinant(mat) {
    const m = mat.map(row => row.map(BigInt)), n = m.length
    let sign = 1n, prev = 1n
    for (let k = 0; k < n - 1; k++) {
      if (m[k][k] === 0n) {
        const swap = m.findIndex((row, i) => i > k && row[k] !== 0n)
        if (swap < 0) return 0n
        ;[m[k], m[swap]] = [m[swap], m[k]]
        sign = -sign
      }
      for (let i = k + 1; i < n; i++)
        for (let j = k + 1; j < n; j++)
          m[i][j] = (m[i][j] * m[k][k] - m[i][k] * m[k][j]) / prev
      prev = m[k][k]
    }
    return n ? sign * m[n - 1][n - 1] : 1n
  }

  adjugate(mat) {
    return mat.map((_, i) => mat.map((_, j) => {
      const minor = mat.filter((_, r) => r !== j).map(row => row.filter((_, c) => c !== i))
      return (i + j) % 2 ? -this.determinant(minor) : this.determinant(minor)
    }))
  }

  toFraction(num, den) {
    let a = num < 0n ? -num : num, b = den < 0n ? -den : den
    while (b) [a, b] = [b, a % b]
    const g = den < 0n ? -a : a
    return `${num / g}/${den / g}`
  }

  modularInverse(value, mod) {
    for (let x = 1; x < mod; x++) if ((value * x) % mod === 1) return x
    return 0
  }

  crearLtxTablaCaracteres(chars) {
    let res = ''
    for (let i = 0; i < chars.length / 10; i++) {
      let c = '', car = '', pos = ''
      for (let j = 0; j < 10; j++) {
        if (chars[10 * i + j]) { c += 'c'; car += `${chars[10 * i + j]}&`; pos += `${10 * i + j}&` }
      }
      res += `\\begin{array}{${c}}${car.slice(0, -1)} \\\\ ${pos.slice(0, -1)} \\\\ \\end{array}\\\\`
    }
    ExtText.tex(res, 'p1TablaDeCaracteres')
  }

  crearLtxMC(mc, text, n) {
    let r1 = '', r2 = ''
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) { r1 += `${text[n * i + j]}&`; r2 += `${mc[i][j]} &` }
      r1 = r1.slice(0, -1) + '\\\\'
      r2 = r2.slice(0, -1) + '\\\\'
    }
    ExtText.tex(`\\begin{matrix}${r1}\\end{matrix} = \\begin{bmatrix}${r2}\\end{bmatrix}`, 'p1MatrizDeCifrado')
  }

  crearLtxMatrices(matrices) {
    let res = '', cont = 0
    for (const m of matrices) {
      res += `\\begin{bmatrix}${m.map(r => `${r[0]} \\\\`).join('')}\\end{bmatrix}, \\,`
      if (++cont > 7) { res += '\\\\'; cont = 0 }
    }
    ExtText.tex(res.slice(0, -4), 'p1Matries')
  }

  crearLtxMCPorMatrices(mc, mats, mpm, mpmMod, n, mod) {
    let res = ''
    for (let f = 0; f < mats.length; f++) {
      let r1 = '', r2 = '', r3 = '', r4 = ''
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) r1 += `${mc[i][j]} &`
        r1 = r1.slice(0, -1) + '\\\\'
        r2 += `${mats[f][i][0]} \\\\`
        r3 += `${mpm[f][i][0]}\\,\\, mod(${mod})\\\\`
        r4 += `${mpmMod[f][i][0]} \\\\`
      }
      res += `\\begin{bmatrix}${r1}\\end{bmatrix} \\times \\begin{bmatrix}${r2}\\end{bmatrix}= \\begin{bmatrix}${r3}\\end{bmatrix} = \\begin{bmatrix}${r4}\\end{bmatrix}\\\\`
    }
    ExtText.tex(res, 'p1MCPorMatrices')
  }

  crearLtxMCInversa(mc, inv, invMod, n, mod) {
    let r1 = '', r2 = '', r3 = ''
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const [d, dn] = inv[i][j].split('/')
        r1 += `${mc[i][j]}&`
        r2 += `\\frac{${d}}{${dn}} \\,\\, mod(${mod}) &`
        r3 += `${invMod[i][j]} &`
      }
      r1 = r1.slice(0, -1) + '\\\\'
      r2 = r2.slice(0, -1) + '\\\\\\\\'
      r3 = r3.slice(0, -1) + '\\\\'
    }
    ExtText.tex(`=\\begin{bmatrix}${r1}\\end{bmatrix}^{-1} \\\\ = \\begin{bmatrix}${r2}\\end{bmatrix}\\\\ = \\begin{bmatrix}${r3}\\end{bmatrix}`, 'p1MCInversa')
  }

  crearLtxMCIPorMatrices(mci, mats, mpm, mpmMod, n, mod) {
    let res = ''
    for (let f = 0; f < mats.length; f++) {
      let r1 = '', r2 = '', r3 = '', r4 = ''
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) r1 += `${mci[i][j]} &`
        r1 = r1.slice(0, -1) + '\\\\'
        r2 += `${mats[f][i][0]} \\\\`
        r3 += `${mpm[f][i][0]}\\,\\, mod(${mod})\\\\`
        r4 += `${mpmMod[f][i][0]} \\\\`
      }
      res += `\\begin{bmatrix}${r1}\\end{bmatrix} \\times \\begin{bmatrix}${r2}\\end{bmatrix}= \\begin{bmatrix}${r3}\\end{bmatrix} = \\begin{bmatrix}${r4}\\end{bmatrix}\\\\`
    }
    ExtText.tex(res, 'p1MCIPorMatrices')
  }

  contextSeters() {
    const options  = ['p1Process', 'p1Introduction', 'p1Instructions'].map(id => document.getElementById(id))
    const contents = ['p1ContProcess', 'p1ContIntroduction', 'p1ContInstructions'].map(id => document.getElementById(id))
    options.forEach((opt, i) => {
      opt?.addEventListener('click', () => {
        options.forEach((o, j) => {
          const active = j === i
          o?.classList.toggle('p1OptionActive', active)
          if (contents[j]) contents[j].style.display = active && !o?.classList.contains('p1OptionActive') ? 'none' : active ? 'block' : 'none'
        })
      })
    })
  }

  starter() {
    this.contextSeters()
    this.i1.value = 'abcdefghijklmnopqrstuvwxyz1234567890 '
    this.i2.value = '2024'
    this.i3.value = ''
    ;[this.i1, this.i2, this.i3].forEach(el => el.addEventListener('input', () => {
      for (const el of [this.i2, this.i3])
        if (this.i1.value) el.value = [...el.value].filter(ch => this.i1.value.includes(ch)).join('')
      this.main()
    }))
  }

  showError(message) {
    this.e1.style.display = 'block'
    this.e1.textContent = message
  }

  main() {
    this.e1.style.display = 'none'
    this.r1.value = this.r2.value = ''
    for (const id of ['p1TablaDeCaracteres', 'p1MatrizDeCifrado', 'p1Matries', 'p1MCPorMatrices', 'p1MCInversa', 'p1MCIPorMatrices'])
      document.getElementById(id).textContent = ''

    const chars = this.i1.value
    const keyText = this.i2.value
    const text = this.i3.value
    if (keyText.length <= 3 || chars.length < 2) return

    const n = Math.floor(Math.sqrt(keyText.length))
    const mod = chars.length
    const mc = this.crearMatrizMC(chars, keyText, n * n, n)

    const det = this.determinant(mc)
    if (det === 0n) return this.showError(t('detZero', 'Determinant = 0'))
    const toMod = v => Number(((v % BigInt(mod)) + BigInt(mod)) % BigInt(mod))
    const detInv = this.modularInverse(toMod(det), mod)
    if (!detInv) return this.showError(t('noInverse', 'No modular inverse'))
    if (!text) return

    const adj = this.adjugate(mc)
    const invFrac = adj.map(row => row.map(v => this.toFraction(v, det)))
    const invMod = adj.map(row => row.map(v => (toMod(v) * detInv) % mod))

    const mats = this.crearMatrices(chars, text, text.length, n)
    const mpm = this.multiplicarMCporMatrices(mc, mats)
    const mpmM = this.modularMatrices(mpm, mod)
    const mpmCI = this.multiplicarMCporMatrices(invMod, mpmM)
    const mpmCIM = this.modularMatrices(mpmCI, mod)

    this.r1.value = this.matricesAMensaje(mpmM, chars)
    this.r2.value = this.matricesAMensaje(mpmCIM, chars)
    this.crearLtxTablaCaracteres(chars)
    this.crearLtxMC(mc, keyText, n)
    this.crearLtxMatrices(mats)
    this.crearLtxMCPorMatrices(mc, mats, mpm, mpmM, n, mod)
    this.crearLtxMCInversa(mc, invFrac, invMod, n, mod)
    this.crearLtxMCIPorMatrices(invMod, mpmM, mpmCI, mpmCIM, n, mod)
  }
}

export default HillCipher
