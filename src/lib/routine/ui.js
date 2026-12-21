import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getDatabase, ref, onValue, set } from 'firebase/database'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { currentLang } from '../notes/i18n.js'
import { icon as ntIcon, GOOGLE } from '../notes/icons.js'
import { FIGURES } from './figures.js'

// The plan carries health information, so it is not in this public code: it
// lives at routine/plan (readable only by the authorized accounts), uploaded
// from the private app repository (app/routine-plan). Progress and the knee
// log sync at routine/state across devices.
const PATHS = { plan: 'routine/plan', done: 'routine/state/done', knee: 'routine/state/knee' }
const PLAN_KEY = 'jm-routine-plan'
let PLAN, KNEE, RULE_24H, EXERCISES, BLOCKS, DAYS, CALENDAR, EVALUATION

function usePlan(p) {
  ;({ PLAN, KNEE, RULE_24H, EXERCISES, BLOCKS, DAYS, EVALUATION } = p)
  CALENDAR = Object.values(p.CALENDAR ?? {})
}

const SVG = {}
const svgOf = fig => (SVG[fig] ??= FIGURES[fig]())

const STR = {
  es: {
    title: 'Rutina', home: 'Aplicaciones', gateDesc: 'Tu plan de entrenamiento en casa con temporizador guiado.', signIn: 'Iniciar sesión con Google', unauthorized: 'Esta cuenta no puede abrir la rutina.', loading: 'Cargando…', spaceMenu: 'Menú de Space', today: 'Hoy', start: 'Empezar sesión', startBlock: 'Iniciar', done: 'hechos',
    knee: 'Semáforo de la rodilla izquierda', plan: 'Sobre el plan', goal: 'Enfoque', gear: 'Implementos',
    work: 'Trabajo', rest: 'Descanso', pause: 'Pausa extra', reps: 'A tu ritmo', prep: 'Prepárate', next: 'Sigue',
    round: 'Ronda', set: 'Serie', ready: 'Listo', finish: 'Sesión terminada', finishText: 'Buen trabajo. Registra cómo respondió la rodilla.',
    close: 'Cerrar', music: 'Música', noSong: 'Toca ▶ para reproducir', prevSong: 'Canción anterior', nextSong: 'Canción siguiente', prev: 'Anterior', skip: 'Siguiente', play: 'Reanudar', hold: 'Pausar', sound: 'Sonido', volume: 'Volumen de los avisos',
    log: '¿Cómo respondió la rodilla hoy?', pain: 'Molestia máxima', morning: 'Al amanecer siguiente: ¿más rigidez, dolor o hinchazón?',
    yes: 'Sí', no: 'No', unknown: 'Sin registrar', sets: 'series', perSet: 'por serie', evalYesterday: 'Ayer', evalGo: 'Puedes retomar de forma gradual tu rutina de 1,5 h.',
    evalWait: 'Aún no: hubo molestia o hinchazón. Repite un día C y vuelve a evaluar.', evalMissing: 'Registra la molestia de ayer y cómo amaneciste para decidir.',
    credits: 'Animaciones propias: mismo personaje y vista en todos los ejercicios; en naranja, lo que trabaja.', min: 'min', untimed: 'Toca Listo al terminar',
  },
  en: {
    title: 'Routine', home: 'Apps', gateDesc: 'Your home workout plan with a guided timer.', signIn: 'Sign in with Google', unauthorized: 'This account cannot open the routine.', loading: 'Loading…', spaceMenu: 'Space menu', today: 'Today', start: 'Start session', startBlock: 'Start', done: 'done',
    knee: 'Left knee traffic light', plan: 'About the plan', goal: 'Focus', gear: 'Equipment',
    work: 'Work', rest: 'Rest', pause: 'Extra rest', reps: 'Your pace', prep: 'Get ready', next: 'Next',
    round: 'Round', set: 'Set', ready: 'Done', finish: 'Session complete', finishText: 'Nice work. Log how the knee responded.',
    close: 'Close', music: 'Music', noSong: 'Tap ▶ to play', prevSong: 'Previous song', nextSong: 'Next song', prev: 'Previous', skip: 'Next', play: 'Resume', hold: 'Pause', sound: 'Sound', volume: 'Cue volume',
    log: 'How did the knee respond today?', pain: 'Peak discomfort', morning: 'Next morning: more stiffness, pain or swelling?',
    yes: 'Yes', no: 'No', unknown: 'Not logged', sets: 'sets', perSet: 'per set', evalYesterday: 'Yesterday', evalGo: 'You can gradually return to your 1.5 h routine.',
    evalWait: 'Not yet: there was discomfort or swelling. Repeat a day C and assess again.', evalMissing: "Log yesterday's discomfort and how you woke up to decide.",
    credits: 'Original animations: same figure and view for every exercise; orange marks what works.', min: 'min', untimed: 'Tap Done when finished',
  },
}

const ICON = {
  grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>',
  prev: '<path d="M15 6l-6 6 6 6"/>',
  next: '<path d="M9 6l6 6-6 6"/>',
  skipBack: '<path d="M6 5v14" /><path d="M18 6v12l-9-6z" fill="currentColor" stroke="none"/>',
  skipFwd: '<path d="M18 5v14" /><path d="M6 6v12l9-6z" fill="currentColor" stroke="none"/>',
  note: '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 10l4 4M20 10l-4 4"/>',
}
const icon = name => `<svg class="rt-i" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`

const DONE_KEY = 'jm-routine-done'
const KNEE_KEY = 'jm-routine-knee'
const read = key => { try { return JSON.parse(localStorage.getItem(key) || '{}') } catch { return {} } }
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch {} }

// Union of both logs; on the same field the local value wins (it may be an
// offline change not uploaded yet).
function merge(remote, local) {
  const out = { ...(remote ?? {}) }
  for (const [date, v] of Object.entries(local ?? {})) out[date] = { ...(out[date] ?? {}), ...v }
  return out
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function defaultDay() {
  const t = localDate()
  if (t <= CALENDAR[0].date) return CALENDAR[0].date
  if (t >= CALENDAR.at(-1).date) return CALENDAR.at(-1).date
  return t
}

// cues: optional native adapter ({ play({ type, notes, level, delay }) }), used
// on Android so the cues follow the alarm volume instead of the media volume.
export function mountRoutine(root, { firebaseApp, signIn, onHome, music = null, cues = null } = {}) {
  let L = currentLang() === 'en' ? 'en' : 'es'
  let s = STR[L]
  const pick = o => (o ? o[L] ?? o.es : '')
  let locale = L === 'es' ? 'es-CO' : 'en-US'
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  let authed = false
  const dayOf = date => CALENDAR.find(d => d.date === date)
  const parse = date => new Date(`${date}T12:00:00`)

  let selected = null
  let done = read(DONE_KEY)
  let knee = read(KNEE_KEY)

  function media(id, cls = '') {
    const ex = EXERCISES[id]
    return `<div class="rt-media rt-media--fig ${ex.mirror ? 'is-mirror' : ''} ${cls}">${svgOf(ex.fig)}</div>`
  }

  function blocksOf(date) {
    const day = dayOf(date)
    if (!day || day.type === 'E') return []
    const main = DAYS[day.type]
    return [
      { key: 'warmup', ...BLOCKS.warmup, ids: BLOCKS.warmup.steps.map(st => st[0]) },
      { key: 'main', name: main.name, time: '5:08 – 5:45', minutes: 37, note: main.format, ids: main.circuit ?? main.steps.map(st => st[0]), main },
      { key: 'knee', ...BLOCKS.knee, ids: BLOCKS.knee.reps },
      { key: 'cooldown', ...BLOCKS.cooldown, ids: BLOCKS.cooldown.steps.map(st => st[0]) },
    ]
  }

  function progress(date) {
    const all = blocksOf(date).flatMap(b => b.ids.map(id => `${b.key}:${id}`))
    const n = all.filter(k => done[date]?.[k]).length
    return { n, total: all.length }
  }

  function kneeLevel(pain) {
    if (pain == null) return ''
    return pain <= 2 ? 'green' : pain <= 4 ? 'yellow' : 'red'
  }

  function doseOf(block, id, secs) {
    if (secs) return `${secs / 60} ${s.min}`
    if (block.key === 'knee') return pick(EXERCISES[id].dose)
    if (block.main?.work) return `${block.main.work} s`
    return ''
  }

  function exerciseRow(block, id, secs) {
    const key = `${block.key}:${id}`
    const isDone = !!done[selected]?.[key]
    const ex = EXERCISES[id]
    return `<li class="rt-ex ${isDone ? 'is-done' : ''}">
      <button class="rt-ex__media" data-view="${id}" data-block="${block.key}" aria-label="${esc(pick(ex.name))}">${media(id)}</button>
      <div class="rt-ex__body">
        <p class="rt-ex__name">${esc(pick(ex.name))}</p>
        <p class="rt-ex__dose">${esc(doseOf(block, id, secs))}</p>
        <p class="rt-ex__cue">${esc(pick(ex.cue))}</p>
      </div>
      <button class="rt-check" data-done="${key}" aria-pressed="${isDone}" aria-label="${esc(pick(ex.name))}">${icon('check')}</button>
    </li>`
  }

  function blockCard(block) {
    const steps = block.key === 'main' ? (block.main.steps ?? null) : (BLOCKS[block.key].steps ?? null)
    const secsOf = id => steps?.find(st => st[0] === id)?.[1]
    return `<section class="rt-block">
      <header class="rt-block__head">
        <div><h3>${esc(pick(block.name))}</h3><p>${block.time} · ${block.minutes} ${s.min}</p></div>
        <button class="rt-btn rt-btn--ghost" data-start="${block.key}">${icon('play')}${s.startBlock}</button>
      </header>
      ${block.note ? `<p class="rt-block__note">${esc(pick(block.note))}</p>` : ''}
      <ul class="rt-list">${block.ids.map(id => exerciseRow(block, id, secsOf(id))).join('')}</ul>
    </section>`
  }

  function kneeLog() {
    const k = knee[selected] ?? {}
    const lvl = kneeLevel(k.pain)
    const label = k.pain == null ? s.unknown : `${k.pain}/10 · ${pick(KNEE.find(x => x.level === lvl).label).split(' (')[0]}`
    const yn = v => `<button class="rt-seg ${k.morning === v ? 'is-on' : ''}" data-morning="${v}">${v ? s.yes : s.no}</button>`
    return `<section class="rt-card rt-log">
      <h3>${s.log}</h3>
      <label class="rt-log__pain"><span>${s.pain}: <b class="rt-dot rt-dot--${lvl}"></b><output>${label}</output></span>
        <input type="range" min="0" max="10" step="1" value="${k.pain ?? 0}" data-pain></label>
      <p class="rt-log__q">${s.morning}</p>
      <div class="rt-segs">${yn(false)}${yn(true)}</div>
    </section>`
  }

  function evaluation() {
    const prev = knee['2026-12-27'] ?? {}
    let verdict = s.evalMissing
    let cls = ''
    if (prev.pain != null && prev.morning != null) {
      const ok = prev.pain <= 2 && prev.morning === false
      verdict = ok ? s.evalGo : s.evalWait
      cls = ok ? 'green' : 'red'
    }
    const painTxt = prev.pain == null ? s.unknown.toLowerCase() : `${prev.pain}/10`
    const mornTxt = prev.morning == null ? s.unknown.toLowerCase() : (prev.morning ? s.yes : s.no).toLowerCase()
    return `<section class="rt-card rt-eval rt-eval--${cls}">
      <p>${esc(pick(EVALUATION.text))}</p>
      <p class="rt-eval__data">${s.evalYesterday}: ${s.pain.toLowerCase()} ${painTxt} · ${s.morning.split(':')[0].toLowerCase()}: ${mornTxt}</p>
      <p class="rt-eval__verdict">${verdict}</p>
    </section>`
  }

  function dayChips() {
    const today = localDate()
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    return CALENDAR.map(d => {
      const p = progress(d.date)
      const lvl = kneeLevel(knee[d.date]?.pain)
      const full = p.total && p.n === p.total
      return `<button class="rt-day ${d.date === selected ? 'is-sel' : ''} ${d.date === today ? 'is-today' : ''} ${full ? 'is-full' : ''}" data-day="${d.date}">
        <span class="rt-day__wd">${fmt.format(parse(d.date)).replace('.', '')}</span>
        <span class="rt-day__n">${Number(d.date.slice(8))}</span>
        <span class="rt-day__t">${d.type === 'E' ? '✓' : d.type}</span>
        <span class="rt-dot rt-dot--${lvl}"></span>
      </button>`
    }).join('')
  }

  function write(key, value) {
    store(key, value)
    if (authed) set(ref(db, key === DONE_KEY ? PATHS.done : PATHS.knee), value).catch(() => {})
  }

  function render() {
    if (!PLAN) return
    selected ??= defaultDay()
    const day = dayOf(selected)
    const scroller = root.querySelector('[data-scroll]')
    const keep = scroller?.scrollTop ?? 0
    const daysKeep = root.querySelector('.rt-days')?.scrollLeft
    const title = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(parse(selected))
    const p = progress(selected)
    const main = day.type === 'E' ? null : DAYS[day.type]
    root.querySelector('.rt-head p').textContent = `${pick(PLAN.range)} · 5:00 – 6:00 p. m.`
    root.querySelector('.rt-body').innerHTML = `
      <nav class="rt-days" aria-label="${s.today}">${dayChips()}</nav>
      <aside class="rt-side">
      <section class="rt-hero">
        <p class="rt-hero__date">${esc(title)}${selected === localDate() ? ` · ${s.today}` : ''}</p>
        <h2>${esc(main ? pick(main.name) : pick(EVALUATION.name))}</h2>
        ${day.focus ? `<p class="rt-hero__focus">${esc(pick(day.focus))}</p>` : ''}
        ${main ? `<div class="rt-bar"><span style="width:${p.total ? (100 * p.n) / p.total : 0}%"></span></div>
        <div class="rt-hero__row"><span>${p.n}/${p.total} ${s.done}</span><button class="rt-btn" data-start="session">${icon('play')}${s.start}</button></div>` : ''}
      </section>
      ${main ? '' : evaluation()}
      <details class="rt-card rt-knee"><summary>${s.knee}</summary>
        <ul>${KNEE.map(k => `<li><b class="rt-dot rt-dot--${k.level}"></b><div><strong>${esc(pick(k.label))}</strong><p>${esc(pick(k.text))}</p></div></li>`).join('')}</ul>
        <p class="rt-knee__rule">${esc(pick(RULE_24H))}</p>
      </details>
      ${kneeLog()}
      <details class="rt-card rt-about"><summary>${s.plan}</summary>
        <p><b>${esc(pick(PLAN.range))}</b> · ${esc(pick(PLAN.schedule))}</p>
        <p><b>${s.goal}:</b> ${esc(pick(PLAN.goal))}</p>
        <p><b>${s.gear}:</b> ${esc(pick(PLAN.gear))}</p>
      </details>
      </aside>
      <div class="rt-main">${blocksOf(selected).map(blockCard).join('')}</div>
      <p class="rt-credits">${s.credits}</p>`
    if (scroller) scroller.scrollTop = keep
    const nav = root.querySelector('.rt-days')
    if (daysKeep != null) nav.scrollLeft = daysKeep
    else nav.querySelector('.is-sel')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }

  root.classList.add('rt')
  root.innerHTML = `
    <div class="rt-gate nt" hidden>
      <div class="nt-gate">
        <div class="nt-gate__card">
          <span class="nt-gate__icon">${ntIcon('flame')}</span>
          <h2 data-rt="title"></h2>
          <p data-rt="gateDesc"></p>
          <p class="nt-gate__error" data-gate="unauthorized" hidden data-rt="unauthorized"></p>
          <p class="nt-gate__loading" data-gate="loading" data-rt="loading"></p>
          <button class="nt-btn nt-btn--light" data-gate="signedout" data-act="signin" hidden>${GOOGLE}<span data-rt="signIn"></span></button>
          ${onHome ? `<button class="nt-btn" data-gate="unauthorized" data-home hidden>${ntIcon('apps')}<span data-rt="spaceMenu"></span></button>` : ''}
        </div>
      </div>
    </div>
    <div class="rt-stage">
    <header class="rt-head">
      ${onHome ? `<button class="rt-icon-btn" data-home data-rt-label="home">${icon('grid')}</button>` : ''}
      <div><h1 data-rt="title"></h1><p></p></div>
    </header>
    <div class="rt-scroll" data-scroll><div class="rt-body"></div></div>
    <div class="rt-viewer" hidden></div>
    <div class="rt-timer" hidden></div>
    </div>
    ${music ? '<div class="rt-mini"></div>' : ''}`
  if (music) root.classList.add('has-mini')

  const viewer = root.querySelector('.rt-viewer')
  const timerEl = root.querySelector('.rt-timer')

  function openViewer(id) {
    const ex = EXERCISES[id]
    viewer.innerHTML = `<div class="rt-sheet">
      <button class="rt-icon-btn rt-sheet__close" data-close-viewer aria-label="${s.close}">${icon('close')}</button>
      ${media(id, 'rt-media--big')}
      <h3>${esc(pick(ex.name))}</h3>
      ${ex.dose ? `<p class="rt-ex__dose">${esc(pick(ex.dose))}</p>` : ''}
      <p>${esc(pick(ex.cue))}</p>
    </div>`
    viewer.hidden = false
  }

  function setDone(key, value, date = selected) {
    done[date] = { ...(done[date] ?? {}) }
    if (value) done[date][key] = true
    else delete done[date][key]
    write(DONE_KEY, done)
  }

  // Guided timer: a flat list of steps; secs null means "until the user taps Done".
  function buildSteps(which) {
    const blocks = blocksOf(selected)
    const pickBlocks = which === 'session' ? blocks : blocks.filter(b => b.key === which)
    const steps = []
    for (const b of pickBlocks) {
      const base = { block: b.key, blockName: pick(b.name) }
      if (b.key === 'main' && b.main.circuit) {
        const { circuit, work, rest, rounds } = b.main
        for (let r = 1; r <= rounds; r++) {
          circuit.forEach((id, i) => {
            const info = `${s.round} ${r}/${rounds} · ${i + 1}/${circuit.length}`
            steps.push({ ...base, id, phase: 'work', secs: work, info, last: r === rounds })
            const lastOfAll = r === rounds && i === circuit.length - 1
            if (!lastOfAll) steps.push({ ...base, id: circuit[(i + 1) % circuit.length], phase: 'rest', secs: rest, info })
            if (r === rounds / 2 && i === circuit.length - 1) steps.push({ ...base, id: circuit[0], phase: 'pause', secs: 60, info })
          })
        }
      } else if (b.key === 'knee') {
        const { reps, sets, rest } = BLOCKS.knee
        for (let set = 1; set <= sets; set++) {
          reps.forEach((id, i) => {
            const info = `${s.set} ${set}/${sets} · ${i + 1}/${reps.length}`
            steps.push({ ...base, id, phase: 'reps', secs: null, info, last: set === sets })
            if (!(set === sets && i === reps.length - 1)) steps.push({ ...base, id: reps[(i + 1) % reps.length], phase: 'rest', secs: rest, info })
          })
        }
      } else {
        const list = b.key === 'main' ? b.main.steps : BLOCKS[b.key].steps
        list.forEach(([id, secs], i) => steps.push({ ...base, id, phase: 'work', secs, info: `${i + 1}/${list.length}`, last: true }))
      }
    }
    return steps
  }

  const timer = { steps: [], i: 0, endAt: 0, left: 0, running: false, tick: null, lock: null, sound: true, volume: Math.min(100, Math.max(0, Number(localStorage.getItem('jm-routine-volume') ?? 70))), date: null, ac: null, lastBeep: null }

  // Subtle cues: exercise uses a brighter triangle wave, rest a soft low sine;
  // starts rise and ends fall. Each note is [Hz, offset s, length s].
  const CUES = {
    workStart: ['triangle', [[659, 0, 0.16], [988, 0.11, 0.3]]],
    workEnd: ['triangle', [[988, 0, 0.16], [659, 0.11, 0.3]]],
    restStart: ['sine', [[392, 0, 0.22], [523, 0.16, 0.4]]],
    restEnd: ['sine', [[523, 0, 0.2], [392, 0.14, 0.32]]],
    tickWork: ['triangle', [[880, 0, 0.07]]],
    tickRest: ['sine', [[587, 0, 0.08]]],
    pause: ['sine', [[440, 0, 0.18]]],
    resume: ['sine', [[587, 0, 0.18]]],
    finish: ['sine', [[523, 0, 0.3], [659, 0.14, 0.3], [784, 0.28, 0.3], [1047, 0.42, 0.7]]],
  }

  function audio() {
    try {
      timer.ac ??= new (window.AudioContext || window.webkitAudioContext)()
      if (timer.ac.state !== 'running') timer.ac.resume().catch(() => {})
      return timer.ac
    } catch { return null }
  }

  function cue(name, delay = 0) {
    if (!timer.sound || !timer.volume) return
    const [type, notes] = CUES[name]
    if (cues) { Promise.resolve(cues.play({ type, notes, level: timer.volume / 100, delay })).catch(() => {}); return }
    const ac = audio()
    if (!ac) return
    const start = ac.currentTime + 0.02 + delay
    const peak = (type === 'sine' ? 0.6 : 0.33) * timer.volume / 100
    for (const [freq, at, len] of notes) {
      const o = ac.createOscillator()
      const g = ac.createGain()
      const t0 = start + at
      o.type = type
      o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len)
      o.connect(g).connect(ac.destination)
      o.start(t0)
      o.stop(t0 + len + 0.02)
    }
  }

  const isWork = step => step && (step.phase === 'work' || step.phase === 'reps')

  function transitionCue(from, to) {
    let delay = 0
    if (from) { cue(isWork(from) ? 'workEnd' : 'restEnd'); delay = 0.42 }
    if (to) cue(isWork(to) ? 'workStart' : 'restStart', delay)
  }

  async function keepAwake(on) {
    try {
      if (on && !timer.lock && navigator.wakeLock) timer.lock = await navigator.wakeLock.request('screen')
      if (!on && timer.lock) { await timer.lock.release(); timer.lock = null }
    } catch {}
  }

  function markStep(step) {
    if (step && step.last && (step.phase === 'work' || step.phase === 'reps')) setDone(`${step.block}:${step.id}`, true, timer.date)
  }

  function go(i, silent = false) {
    const from = timer.steps[timer.i]
    timer.i = Math.max(0, Math.min(i, timer.steps.length))
    const step = timer.steps[timer.i]
    timer.left = step?.secs ?? 0
    timer.endAt = Date.now() + timer.left * 1000
    timer.lastBeep = null
    if (step && !silent) transitionCue(from === step ? null : from, step)
    paintTimer()
  }

  function advance() {
    markStep(timer.steps[timer.i])
    go(timer.i + 1)
    if (timer.i >= timer.steps.length) finishTimer()
  }

  function loop() {
    const step = timer.steps[timer.i]
    if (!timer.running || !step || step.secs == null) return
    timer.left = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000))
    if (timer.left <= 3 && timer.left > 0 && timer.lastBeep !== timer.left) { timer.lastBeep = timer.left; cue(isWork(step) ? 'tickWork' : 'tickRest') }
    if (timer.left <= 0) advance()
    else updateClock()
  }

  function startTimer(which) {
    timer.steps = buildSteps(which)
    if (!timer.steps.length) return
    timer.date = selected
    timer.running = true
    timerEl.hidden = false
    audio()
    timer.i = 0
    go(0, true)
    cue(isWork(timer.steps[0]) ? 'workStart' : 'restStart')
    clearInterval(timer.tick)
    timer.tick = setInterval(loop, 250)
    keepAwake(true)
  }

  function togglePause() {
    const step = timer.steps[timer.i]
    if (timer.running) {
      timer.running = false
      keepAwake(false)
      cue('pause')
    } else {
      timer.running = true
      if (step?.secs != null) timer.endAt = Date.now() + timer.left * 1000
      keepAwake(true)
      cue('resume')
    }
    paintTimer()
  }

  function closeTimer() {
    clearInterval(timer.tick)
    timer.running = false
    keepAwake(false)
    timerEl.hidden = true
    timerEl.innerHTML = ''
    render()
  }

  function finishTimer() {
    clearInterval(timer.tick)
    timer.running = false
    keepAwake(false)
    cue('workEnd')
    cue('finish', 0.45)
    timerEl.innerHTML = `<div class="rt-tm rt-tm--end">
      <button class="rt-icon-btn rt-tm__close" data-tm="close" aria-label="${s.close}">${icon('close')}</button>
      <div class="rt-tm__done">${icon('check')}</div>
      <h2>${s.finish}</h2><p>${s.finishText}</p>
      <button class="rt-btn" data-tm="close">${s.close}</button>
    </div>`
  }

  function updateClock() {
    const step = timer.steps[timer.i]
    const clock = timerEl.querySelector('.rt-tm__clock')
    const ring = timerEl.querySelector('.rt-tm__ring path:last-child')
    if (!clock || !step) return
    clock.textContent = step.secs == null ? s.ready : mmss(timer.left)
    if (ring && step.secs) ring.style.strokeDashoffset = String(1 - timer.left / step.secs)
  }

  function paintTimer() {
    const step = timer.steps[timer.i]
    if (!step) return
    const ex = EXERCISES[step.id]
    const phaseName = { work: s.work, rest: s.rest, pause: s.pause, reps: s.reps }[step.phase]
    const resting = step.phase === 'rest' || step.phase === 'pause'
    const after = timer.steps.slice(timer.i + 1).find(st => st.phase === 'work' || st.phase === 'reps')
    timerEl.innerHTML = `<div class="rt-tm rt-tm--${step.phase}">
      <header class="rt-tm__head">
        <div class="rt-tm__title"><p>${esc(step.blockName)}</p><p class="rt-tm__info">${esc(step.info)}</p></div>
        <div class="rt-tm__ctl">
          <button class="rt-icon-btn" data-tm="prev" aria-label="${s.prev}">${icon('prev')}</button>
          <button class="rt-icon-btn rt-tm__main" data-tm="toggle" aria-label="${timer.running ? s.hold : s.play}">${icon(timer.running ? 'pause' : 'play')}</button>
          <button class="rt-icon-btn" data-tm="next" aria-label="${s.skip}">${icon('next')}</button>
        </div>
        <div class="rt-tm__vol">
          <button class="rt-icon-btn rt-tm__volbtn" data-tm="sound" aria-label="${s.volume}" aria-expanded="${!!timer.volOpen}">${icon(timer.sound && timer.volume ? 'sound' : 'mute')}</button>
          ${timer.volOpen ? `<div class="rt-tm__volpop"><input type="range" min="0" max="100" step="5" value="${timer.volume}" data-vol aria-label="${s.volume}"><b>${timer.volume}%</b></div>` : ''}
        </div>
        <button class="rt-icon-btn" data-tm="close" aria-label="${s.close}">${icon('close')}</button>
      </header>
      ${media(step.id, 'rt-media--big')}
      <p class="rt-tm__phase">${resting ? `${phaseName} · ${s.prep}` : phaseName}</p>
      <h2 class="rt-tm__name">${esc(pick(ex.name))}</h2>
      <p class="rt-tm__cue">${esc(step.phase === 'reps' ? `${pick(ex.dose)} · ${s.untimed}` : pick(ex.cue))}</p>
      <div class="rt-tm__dial">
        ${step.secs != null ? `<svg class="rt-tm__ring" viewBox="0 0 300 100"><path d="M150 3H253A47 47 0 0 1 253 97H47A47 47 0 0 1 47 3Z"/><path d="M150 3H253A47 47 0 0 1 253 97H47A47 47 0 0 1 47 3Z" pathLength="1"/></svg>` : ''}
        <button class="rt-tm__clock" ${step.secs == null ? 'data-tm="next"' : 'disabled'}></button>
      </div>
      <p class="rt-tm__next">${after && !resting ? `${s.next}: ${esc(pick(EXERCISES[after.id].name))}` : '&nbsp;'}</p>
    </div>`
    updateClock()
  }

  root.addEventListener('change', e => {
    if (!e.target.matches('[data-vol]')) return
    timer.volume = Number(e.target.value)
    timer.sound = timer.volume > 0
    localStorage.setItem('jm-routine-volume', String(timer.volume))
    cue('resume')
    paintTimer()
  })

  root.addEventListener('input', e => {
    if (!e.target.matches('[data-vol]')) return
    const out = e.target.nextElementSibling
    if (out) out.textContent = `${e.target.value}%`
  })

  root.addEventListener('click', e => {
    const t = e.target.closest('button, summary')
    if (!t) return
    if (t.matches('[data-home]')) onHome?.()
    else if (t.dataset.act === 'signin') signIn?.()
    else if (t.dataset.day) { selected = t.dataset.day; render(); root.querySelector('[data-scroll]').scrollTop = 0 }
    else if (t.dataset.done) { const on = t.getAttribute('aria-pressed') !== 'true'; setDone(t.dataset.done, on); render() }
    else if (t.dataset.view) openViewer(t.dataset.view)
    else if (t.matches('[data-close-viewer]')) viewer.hidden = true
    else if (t.dataset.start) startTimer(t.dataset.start)
    else if (t.dataset.morning) {
      knee[selected] = { ...(knee[selected] ?? {}), morning: t.dataset.morning === 'true' }
      write(KNEE_KEY, knee); render()
    } else if (t.dataset.tm) {
      const a = t.dataset.tm
      audio()
      if (a === 'close') closeTimer()
      else if (a === 'toggle') togglePause()
      else if (a === 'next') advance()
      else if (a === 'prev') go(timer.i - 1)
      else if (a === 'sound') { timer.volOpen = !timer.volOpen; paintTimer() }
    }
  })
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.hidden = true })
  root.addEventListener('input', e => {
    if (!e.target.matches('[data-pain]')) return
    const pain = Number(e.target.value)
    knee[selected] = { ...(knee[selected] ?? {}), pain }
    write(KNEE_KEY, knee)
    const lvl = kneeLevel(pain)
    const out = root.querySelector('.rt-log output')
    out.textContent = `${pain}/10 · ${pick(KNEE.find(x => x.level === lvl).label).split(' (')[0]}`
    out.previousElementSibling.className = `rt-dot rt-dot--${lvl}`
  })
  root.addEventListener('change', e => { if (e.target.matches('[data-pain]')) render() })

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && timer.running) { audio(); loop(); if (!timer.lock) keepAwake(true) }
  })

  // Compact controls for the Music tool's player, which keeps playing here.
  const mini = root.querySelector('.rt-mini')
  let player = null
  let unsubPlayer = null
  function paintMini() {
    if (!mini) return
    const t = player?.current
    const playing = !!player?.playing
    mini.innerHTML = `<button class="rt-mini__info" data-mini="open" aria-label="${s.music}">
        <span class="rt-mini__cover">${t?.cover ? `<img src="${esc(t.cover)}" alt="" onerror="this.remove()">` : ''}${icon('note')}</span>
        <span class="rt-mini__text"><b>${esc(t?.title || s.music)}</b><small>${esc(t ? t.artist || '' : s.noSong)}</small></span>
      </button>
      <button class="rt-mini__btn" data-mini="prev" aria-label="${s.prevSong}">${icon('skipBack')}</button>
      <button class="rt-mini__btn rt-mini__play" data-mini="toggle" aria-label="${playing ? s.hold : s.play}">${icon(playing ? 'pause' : 'play')}</button>
      <button class="rt-mini__btn" data-mini="next" aria-label="${s.nextSong}">${icon('skipFwd')}</button>`
  }
  function connectMusic() {
    if (!music || player) return player
    player = music.player()
    if (player) unsubPlayer = player.subscribe(kind => { if (kind !== 'time') paintMini() })
    return player
  }
  if (mini) {
    connectMusic()
    paintMini()
    mini.addEventListener('click', e => {
      const a = e.target.closest('[data-mini]')?.dataset.mini
      if (!a) return
      if (a === 'open') { music.open(); return }
      const p = connectMusic()
      if (!p) return
      if (a === 'toggle') p.toggle()
      else if (a === 'next') p.next()
      else if (a === 'prev') p.prev()
      paintMini()
    })
  }

  const stage = root.querySelector('.rt-stage')
  const gate = root.querySelector('.rt-gate')

  function labels() {
    root.querySelectorAll('[data-rt]').forEach(el => { el.textContent = s[el.dataset.rt] })
    root.querySelectorAll('[data-rt-label]').forEach(el => el.setAttribute('aria-label', s[el.dataset.rtLabel]))
  }

  function showGate(kind) {
    stage.hidden = true
    if (mini) mini.hidden = true
    gate.hidden = false
    gate.querySelectorAll('[data-gate]').forEach(el => { el.hidden = el.dataset.gate !== kind })
  }

  function showPlan() {
    if (!PLAN) { showGate('loading'); return }
    gate.hidden = true
    stage.hidden = false
    if (mini) mini.hidden = false
    render()
  }

  function onLang() {
    L = currentLang() === 'en' ? 'en' : 'es'
    s = STR[L]
    locale = L === 'es' ? 'es-CO' : 'en-US'
    labels()
    render()
    paintMini()
  }
  window.addEventListener('langchanged', onLang)

  let cachedPlan = null
  try { cachedPlan = JSON.parse(localStorage.getItem(PLAN_KEY)) } catch {}
  if (cachedPlan) usePlan(cachedPlan)
  labels()
  if (PLAN) showPlan()
  else showGate('loading')

  let unsubs = []
  function stopSync() {
    unsubs.forEach(fn => fn())
    unsubs = []
  }

  function startSync() {
    if (unsubs.length) return
    unsubs.push(onValue(ref(db, PATHS.plan), snap => {
      const plan = snap.val()
      if (!plan) return
      store(PLAN_KEY, plan)
      usePlan(plan)
      showPlan()
    }))
    let first = { done: true, knee: true }
    for (const [name, key] of [['done', DONE_KEY], ['knee', KNEE_KEY]]) {
      unsubs.push(onValue(ref(db, PATHS[name]), snap => {
        const local = name === 'done' ? done : knee
        const value = first[name] ? merge(snap.val(), local) : (snap.val() ?? {})
        if (first[name] && JSON.stringify(value) !== JSON.stringify(snap.val() ?? {})) set(ref(db, PATHS[name]), value).catch(() => {})
        first[name] = false
        if (name === 'done') done = value
        else knee = value
        store(key, value)
        if (PLAN && !stage.hidden) render()
      }))
    }
  }

  const unsubAuth = onAuthStateChanged(getAuth(firebaseApp), user => {
    if (!user || !isAllowed(user)) {
      authed = false
      stopSync()
      for (const key of [PLAN_KEY, DONE_KEY, KNEE_KEY]) { try { localStorage.removeItem(key) } catch {} }
      PLAN = null
      done = {}
      knee = {}
      showGate(user ? 'unauthorized' : 'signedout')
      return
    }
    authed = true
    startSync()
    showPlan()
  })

  return {
    back() {
      if (!viewer.hidden) { viewer.hidden = true; return true }
      if (!timerEl.hidden) { closeTimer(); return true }
      return false
    },
    refresh() { render(); paintMini() },
    flush() {},
    destroy() { clearInterval(timer.tick); unsubPlayer?.(); stopSync(); unsubAuth(); window.removeEventListener('langchanged', onLang) },
  }
}
