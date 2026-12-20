import { keepRanges } from './mp3.js'

// Song trimmer: zoomable waveform, drag to select, cuts anywhere (start,
// middle, end), undo, snapping to the quietest point nearby, and playback of
// the result, of the selection or of a join (a few seconds around a cut, as
// it will sound). Resolves with the cuts ([[start, end], ...] in seconds) or
// null when cancelled. Playback uses WebAudio so cuts are skipped exactly.
const BLOCK = 512
const JOIN_PREVIEW = 3
const SNAP_WINDOW = 0.25

const fmt = s => {
  s = Math.max(0, s)
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`
}
const parse = v => {
  const m = /^\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(v || '')
  return m ? (+(m[1] || 0)) * 60 + parseFloat(m[2].replace(',', '.')) : NaN
}

export async function openTrimmer({ root, bytes, title = '', cuts: initial = [], t, icon }) {
  const dlg = document.createElement('dialog')
  dlg.className = 'mu-dialog mu-dialog--wide mu-trim'
  dlg.innerHTML = `<div class="mu-trim__loading">${t('trimLoading')}</div>`
  root.appendChild(dlg)
  dlg.showModal()

  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  let audio
  try {
    audio = await ctx.decodeAudioData(bytes.slice(0).buffer)
  } catch {
    ctx.close()
    dlg.remove()
    throw new Error(t('trimDecodeFailed'))
  }
  const dur = audio.duration
  const sr = audio.sampleRate
  const peaks = new Float32Array(Math.ceil(audio.length / BLOCK))
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const d = audio.getChannelData(c)
    for (let i = 0; i < d.length; i++) {
      const v = Math.abs(d[i])
      const k = (i / BLOCK) | 0
      if (v > peaks[k]) peaks[k] = v
    }
  }
  const blockSec = BLOCK / sr

  let cuts = keepRanges(initial, dur).cuts
  const history = []
  let sel = null
  let head = 0
  let view = { start: 0, span: dur }
  let resultMode = true
  let snapOn = true
  let play = null
  let raf = 0

  dlg.innerHTML = `
    <form method="dialog" class="mu-form">
      <div class="mu-trim__head">
        <h3>${t('trimTitle')}</h3>
        <p class="mu-sub">${title ? `<b>${esc(title)}</b> · ` : ''}<span data-tr-sum></span></p>
      </div>
      <div class="mu-trim__wave" data-tr-wave><canvas></canvas></div>
      <div class="mu-trim__mini" data-tr-mini><canvas></canvas></div>
      <div class="mu-trim__bar">
        <span class="mu-trim__pos" data-tr-pos>0:00.0</span>
        <span class="mu-grow mu-trim__selinfo" data-tr-selinfo></span>
        <button type="button" class="nt-icon" data-tr="zoomOut" title="${t('trimZoomOut')}">${icon('minus')}</button>
        <button type="button" class="nt-icon" data-tr="zoomIn" title="${t('trimZoomIn')}">${icon('plus')}</button>
      </div>
      <div class="mu-trim__transport">
        <button type="button" class="nt-icon" data-tr="back" title="−5 s">${icon('prev')}</button>
        <button type="button" class="mu-trim__play" data-tr="play" title="${t('play')}">${icon('play')}</button>
        <button type="button" class="nt-icon" data-tr="fwd" title="+5 s">${icon('next')}</button>
        <label class="mu-trim__check"><input type="checkbox" data-tr-mode checked /><span>${t('trimResultMode')}</span></label>
      </div>
      <div class="mu-trim__actions">
        <button type="button" class="nt-btn nt-btn--primary" data-tr="cut" disabled>${icon('x')}<span>${t('trimCutSel')}</span></button>
        <button type="button" class="nt-btn" data-tr="playSel" disabled>${icon('play')}<span>${t('trimPlaySel')}</span></button>
        <button type="button" class="nt-btn" data-tr="cutStart">${t('trimCutStart')}</button>
        <button type="button" class="nt-btn" data-tr="cutEnd">${t('trimCutEnd')}</button>
        <button type="button" class="nt-btn" data-tr="silence">${t('trimSilence')}</button>
        <button type="button" class="nt-btn nt-btn--ghost" data-tr="undo" disabled>${icon('restore')}<span>${t('trimUndo')}</span></button>
      </div>
      <label class="mu-trim__check"><input type="checkbox" data-tr-snap checked /><span>${t('trimSnap')}</span></label>
      <div class="mu-trim__cuts" data-tr-cuts></div>
      <p class="mu-sub">${t('trimHint')}</p>
      <div class="mu-form__actions">
        <button type="button" class="nt-btn" data-tr="cancel">${t('cancel')}</button>
        <button type="button" class="nt-btn nt-btn--primary" data-tr="save">${t('trimApply')}</button>
      </div>
    </form>`

  const $ = s => dlg.querySelector(s)
  const wave = $('[data-tr-wave] canvas')
  const mini = $('[data-tr-mini] canvas')
  const css = getComputedStyle(dlg)
  const color = name => css.getPropertyValue(name).trim()
  const colors = {
    keep: color('--nt-primary') || '#088',
    cut: '#d64545',
    muted: color('--nt-muted') || '#888',
    sel: '#2f7bff',
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) }

  function setCuts(next, record = true) {
    if (record) history.push(cuts.map(c => [...c]))
    cuts = keepRanges(next, dur).cuts
    if (play) restartPlayback()
    refresh()
  }

  const inCut = time => cuts.find(([a, b]) => time >= a && time < b)

  function snap(time) {
    if (!snapOn || time <= 0 || time >= dur) return time
    const from = Math.max(0, Math.floor((time - SNAP_WINDOW) / blockSec))
    const to = Math.min(peaks.length - 1, Math.ceil((time + SNAP_WINDOW) / blockSec))
    let best = Math.round(time / blockSec)
    for (let k = from; k <= to; k++) if (peaks[k] < peaks[best]) best = k
    return Math.min(dur, best * blockSec)
  }

  // ---------- drawing ----------
  function fit(canvas) {
    const r = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const w = Math.max(1, Math.round(r.width * dpr))
    const h = Math.max(1, Math.round(r.height * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    return { w, h, dpr }
  }

  function drawWave(canvas, start, span, { ticks = false } = {}) {
    const { w, h, dpr } = fit(canvas)
    const g = canvas.getContext('2d')
    g.clearRect(0, 0, w, h)
    const x = time => ((time - start) / span) * w
    const mid = h / 2
    const perPx = span / w
    for (let px = 0; px < w; px++) {
      const t0 = start + px * perPx
      const k0 = Math.floor(t0 / blockSec)
      const k1 = Math.max(k0 + 1, Math.floor((t0 + perPx) / blockSec))
      let m = 0
      for (let k = k0; k < k1 && k < peaks.length; k++) if (peaks[k] > m) m = peaks[k]
      const bar = Math.max(dpr, m * (h * 0.46))
      g.fillStyle = inCut(t0) ? colors.muted : colors.keep
      g.globalAlpha = inCut(t0) ? 0.45 : 1
      g.fillRect(px, mid - bar, 1, bar * 2)
    }
    g.globalAlpha = 1
    for (const [a, b] of cuts) {
      g.fillStyle = 'rgba(214, 69, 69, 0.16)'
      g.fillRect(x(a), 0, x(b) - x(a), h)
      g.fillStyle = colors.cut
      g.fillRect(x(a), 0, dpr, h)
      g.fillRect(x(b) - dpr, 0, dpr, h)
    }
    if (sel) {
      const [a, b] = sel
      g.fillStyle = 'rgba(47, 123, 255, 0.18)'
      g.fillRect(x(a), 0, x(b) - x(a), h)
      g.fillStyle = colors.sel
      for (const e of [a, b]) {
        g.fillRect(x(e) - dpr, 0, 2 * dpr, h)
        g.fillRect(x(e) - 4 * dpr, 0, 8 * dpr, 6 * dpr)
        g.fillRect(x(e) - 4 * dpr, h - 6 * dpr, 8 * dpr, 6 * dpr)
      }
    }
    if (ticks) {
      const step = [1, 2, 5, 10, 15, 30, 60, 120].find(s => (s / span) * w > 70 * dpr) || 300
      g.fillStyle = colors.muted
      g.font = `${10 * dpr}px system-ui, sans-serif`
      for (let s = Math.ceil(start / step) * step; s < start + span; s += step) {
        g.fillRect(x(s), 0, dpr, 4 * dpr)
        g.fillText(fmt(s).replace(/\.\d$/, ''), x(s) + 3 * dpr, 12 * dpr)
      }
    }
    const pos = position()
    g.fillStyle = '#fff'
    g.globalCompositeOperation = 'difference'
    g.fillRect(x(pos) - dpr / 2, 0, 2 * dpr, h)
    g.globalCompositeOperation = 'source-over'
    return { w, dpr }
  }

  function draw() {
    drawWave(wave, view.start, view.span, { ticks: true })
    const { w, dpr } = drawWave(mini, 0, dur)
    if (view.span < dur) {
      const g = mini.getContext('2d')
      g.strokeStyle = colors.sel
      g.lineWidth = 2 * dpr
      g.strokeRect((view.start / dur) * w + dpr, dpr, (view.span / dur) * w - 2 * dpr, mini.height - 2 * dpr)
    }
    $('[data-tr-pos]').textContent = fmt(position())
  }

  function refresh() {
    const keep = keepRanges(cuts, dur).keep
    const result = keep.reduce((s, [a, b]) => s + b - a, 0)
    $('[data-tr-sum]').textContent = t('trimSummary', { a: fmt(dur).replace(/\.\d$/, ''), b: fmt(result).replace(/\.\d$/, ''), n: cuts.length })
    $('[data-tr-selinfo]').textContent = sel ? `${fmt(sel[0])} – ${fmt(sel[1])} (${(sel[1] - sel[0]).toFixed(1)} s)` : ''
    $('[data-tr="cut"]').disabled = !sel
    $('[data-tr="playSel"]').disabled = !sel
    $('[data-tr="undo"]').disabled = !history.length
    $('[data-tr="save"]').disabled = result < 1
    $('[data-tr-cuts]').innerHTML = cuts.length ? cuts.map(([a, b], i) => `
      <div class="mu-trim__cut" data-cut="${i}">
        <span class="mu-trim__cutn">${i + 1}</span>
        <input class="mu-input" data-cut-edge="0" value="${fmt(a)}" inputmode="decimal" aria-label="${t('trimFrom')}" />
        <span>–</span>
        <input class="mu-input" data-cut-edge="1" value="${fmt(b)}" inputmode="decimal" aria-label="${t('trimTo')}" />
        <small>${(b - a).toFixed(1)} s</small>
        <span class="mu-grow"></span>
        <button type="button" class="nt-icon" data-cut-act="join" title="${t('trimPlayJoin')}">${icon('play')}</button>
        <button type="button" class="nt-icon" data-cut-act="show" title="${t('trimShow')}">${icon('search')}</button>
        <button type="button" class="nt-icon" data-cut-act="remove" title="${t('trimRestore')}">${icon('x')}</button>
      </div>`).join('') : `<p class="mu-sub">${t('trimNoCuts')}</p>`
    draw()
  }

  // ---------- playback ----------
  function position() {
    if (!play) return head
    const now = ctx.currentTime
    for (const s of play.segs) if (now < s.at + (s.to - s.from)) return now < s.at ? s.from : s.from + (now - s.at)
    return play.segs[play.segs.length - 1].to
  }

  function stop(keepHead = true) {
    if (play) {
      if (keepHead) head = Math.min(dur, position())
      play.sources.forEach(s => { try { s.stop() } catch {} })
      play = null
    }
    cancelAnimationFrame(raf)
    $('[data-tr="play"]').innerHTML = icon('play')
    draw()
  }

  function startPlayback(segs, kind = 'main') {
    stop()
    if (ctx.state !== 'running') ctx.resume()
    segs = segs.filter(([a, b]) => b - a > 0.02)
    if (!segs.length) return
    let at = ctx.currentTime + 0.06
    const sources = []
    const placed = []
    for (const [from, to] of segs) {
      const src = ctx.createBufferSource()
      src.buffer = audio
      src.connect(ctx.destination)
      src.start(at, from, to - from)
      sources.push(src)
      placed.push({ at, from, to })
      at += to - from
    }
    play = { sources, segs: placed, end: at, kind }
    $('[data-tr="play"]').innerHTML = icon('pause')
    const loop = () => {
      if (!play) return
      if (ctx.currentTime >= play.end) {
        const back = play.kind === 'main' ? dur : play.segs[0].from
        stop(false)
        head = back
        draw()
        return
      }
      const p = position()
      if (p < view.start || p > view.start + view.span) setView(p - view.span * 0.1)
      draw()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
  }

  function mainSegments(from) {
    if (!resultMode) return [[from, dur]]
    const keep = keepRanges(cuts, dur).keep
    return keep.filter(([, b]) => b > from).map(([a, b]) => [Math.max(a, from), b])
  }

  function restartPlayback() {
    if (play?.kind === 'main') startPlayback(mainSegments(position()))
  }

  function togglePlay() {
    if (play) { stop(); return }
    if (head >= dur - 0.05) head = 0
    startPlayback(mainSegments(head))
  }

  // ---------- view and pointer ----------
  function setView(start, span = view.span) {
    span = Math.min(dur, Math.max(Math.min(2, dur), span))
    view = { start: Math.min(Math.max(0, start), dur - span), span }
  }

  function zoom(factor, center = position()) {
    const ratio = (center - view.start) / view.span
    const span = view.span / factor
    setView(center - ratio * Math.min(dur, Math.max(2, span)), span)
    draw()
  }

  const timeAt = (canvas, clientX, start, span) => {
    const r = canvas.getBoundingClientRect()
    return Math.min(dur, Math.max(0, start + ((clientX - r.left) / r.width) * span))
  }

  const pointers = new Map()
  let drag = null
  let pinch = null
  wave.style.touchAction = 'none'
  mini.style.touchAction = 'none'

  wave.addEventListener('pointerdown', e => {
    wave.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e.clientX)
    if (pointers.size === 2) {
      const [x1, x2] = [...pointers.values()]
      pinch = { dist: Math.abs(x1 - x2) || 1, span: view.span, center: timeAt(wave, (x1 + x2) / 2, view.start, view.span) }
      drag = null
      return
    }
    const time = timeAt(wave, e.clientX, view.start, view.span)
    const pxPerSec = wave.getBoundingClientRect().width / view.span
    const near = sel && [0, 1].find(k => Math.abs(sel[k] - time) * pxPerSec < 14)
    drag = near != null && near !== false ? { edge: near, moved: true } : { origin: time, x: e.clientX, moved: false }
  })
  wave.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, e.clientX)
    if (pinch && pointers.size === 2) {
      const [x1, x2] = [...pointers.values()]
      const span = pinch.span * (pinch.dist / (Math.abs(x1 - x2) || 1))
      const r = wave.getBoundingClientRect()
      const ratio = ((x1 + x2) / 2 - r.left) / r.width
      setView(pinch.center - ratio * Math.min(dur, Math.max(2, span)), span)
      draw()
      return
    }
    if (!drag) return
    const time = timeAt(wave, e.clientX, view.start, view.span)
    if (drag.edge != null) {
      sel[drag.edge] = time
      if (sel[0] > sel[1]) { sel.reverse(); drag.edge = 1 - drag.edge }
    } else if (drag.moved || Math.abs(e.clientX - drag.x) > 6) {
      drag.moved = true
      sel = [Math.min(drag.origin, time), Math.max(drag.origin, time)]
    }
    refresh()
  })
  const release = e => {
    pointers.delete(e.pointerId)
    if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return }
    if (drag && !drag.moved) {
      const time = timeAt(wave, e.clientX, view.start, view.span)
      if (sel && (time < sel[0] || time > sel[1])) sel = null
      const wasPlaying = !!play
      stop(false)
      head = time
      if (wasPlaying) startPlayback(mainSegments(head))
      refresh()
    } else if (drag && sel && sel[1] - sel[0] < 0.05) {
      sel = null
      refresh()
    }
    drag = null
  }
  wave.addEventListener('pointerup', release)
  wave.addEventListener('pointercancel', release)
  wave.addEventListener('wheel', e => {
    e.preventDefault()
    if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoom(e.deltaY < 0 ? 1.25 : 0.8, timeAt(wave, e.clientX, view.start, view.span))
    else { setView(view.start + (e.deltaX / wave.getBoundingClientRect().width) * view.span); draw() }
  }, { passive: false })

  const miniMove = e => {
    if (!(e.buttons & 1) && e.type === 'pointermove') return
    setView(timeAt(mini, e.clientX, 0, dur) - view.span / 2)
    draw()
  }
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); miniMove(e) })
  mini.addEventListener('pointermove', miniMove)

  // ---------- actions ----------
  const result = new Promise(resolve => {
    const finish = value => {
      stop(false)
      ctx.close().catch(() => {})
      window.removeEventListener('resize', draw)
      dlg.close()
      dlg.remove()
      resolve(value)
    }
    dlg.addEventListener('cancel', e => { e.preventDefault(); finish(null) })
    dlg.addEventListener('click', e => {
      const b = e.target.closest('[data-tr]')
      const cb = e.target.closest('[data-cut-act]')
      if (cb) {
        const i = +cb.closest('[data-cut]').dataset.cut
        const [a, z] = cuts[i]
        if (cb.dataset.cutAct === 'remove') setCuts(cuts.filter((_, k) => k !== i))
        else if (cb.dataset.cutAct === 'join') startPlayback([[Math.max(0, a - JOIN_PREVIEW), a], [z, Math.min(dur, z + JOIN_PREVIEW)]], 'join')
        else if (cb.dataset.cutAct === 'show') { const pad = Math.max(1, (z - a) * 0.3); setView(a - pad, z - a + 2 * pad); sel = [a, z]; refresh() }
        return
      }
      if (!b) return
      switch (b.dataset.tr) {
        case 'play': togglePlay(); break
        case 'back': case 'fwd': {
          const wasPlaying = !!play
          const p = position() + (b.dataset.tr === 'fwd' ? 5 : -5)
          stop(false)
          head = Math.min(dur, Math.max(0, p))
          if (wasPlaying) startPlayback(mainSegments(head))
          draw()
          break
        }
        case 'zoomIn': zoom(2); break
        case 'zoomOut': zoom(0.5); break
        case 'cut': if (sel) { const c = [snap(sel[0]), snap(sel[1])]; sel = null; setCuts([...cuts, c]) } break
        case 'playSel': if (sel) startPlayback([sel], 'sel'); break
        case 'cutStart': if (position() > 0.05) setCuts([...cuts, [0, snap(position())]]); break
        case 'cutEnd': if (position() < dur - 0.05) setCuts([...cuts, [snap(position()), dur]]); break
        case 'silence': {
          const loud = 0.012
          let k = 0
          while (k < peaks.length && peaks[k] < loud) k++
          let z = peaks.length - 1
          while (z > k && peaks[z] < loud) z--
          const next = [...cuts]
          const lead = k * blockSec - 0.05
          const tail = (z + 1) * blockSec + 0.05
          if (lead > 0.2) next.push([0, lead])
          if (dur - tail > 0.2) next.push([tail, dur])
          if (next.length !== cuts.length) setCuts(next)
          break
        }
        case 'undo': if (history.length) setCuts(history.pop(), false); break
        case 'cancel': finish(null); break
        case 'save': finish(cuts.map(c => [...c])); break
      }
    })
  })

  dlg.addEventListener('change', e => {
    if (e.target.matches('[data-tr-mode]')) { resultMode = e.target.checked; restartPlayback(); return }
    if (e.target.matches('[data-tr-snap]')) { snapOn = e.target.checked; return }
    const inp = e.target.closest('[data-cut-edge]')
    if (!inp) return
    const i = +inp.closest('[data-cut]').dataset.cut
    const v = parse(inp.value)
    if (!Number.isFinite(v)) { refresh(); return }
    const next = cuts.map(c => [...c])
    next[i][+inp.dataset.cutEdge] = Math.min(dur, Math.max(0, v))
    setCuts(next)
  })
  dlg.addEventListener('keydown', e => {
    if (e.target.matches('input[type="text"], input:not([type]), input[inputmode]')) return
    if (e.key === ' ') { e.preventDefault(); togglePlay() }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); $('[data-tr="cut"]').click() }
    else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('[data-tr="undo"]').click() }
  })
  window.addEventListener('resize', draw)
  requestAnimationFrame(refresh)
  return result
}
