import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { isAllowed } from '../notes/config.js'
import { icon, GOOGLE } from '../notes/icons.js'
import { BROADCAST_TTL, LOCK_TTL, broadcastActive, lockActive, fmtCountdown } from '../core/settings.js'
import { DESTINATIONS } from '../../data/destinations'
import { t } from './i18n.js'

const LS_USER = 'jm-websettings-user'
const FONTS = [['__default', null], ['inter', 'Inter'], ['roboto', 'Roboto'], ['playfair', 'Playfair Display'], ['montserrat', 'Montserrat'], ['fira-code', 'Fira Code']]
const COLORS = ['primary', 'text', 'bg', 'muted']
const DEFAULT_COLORS = { primary: '#008888', text: '#000000', bg: '#ffffff', muted: '#666666' }
const PRESETS = {
  grayscale: { primary: '#555555', text: '#111111', bg: '#f5f5f5', muted: '#666666' },
  pastels: { primary: '#6b9fae', text: '#2c4a52', bg: '#f0fafc', muted: '#8fb0bc' },
  warm: { primary: '#c07840', text: '#2a1a00', bg: '#fdf4e8', muted: '#a07850' },
  vintage: { primary: '#8b6914', text: '#2c1a00', bg: '#f5ecd7', muted: '#9a8050' },
  neon: { primary: '#00ff88', text: '#ccffee', bg: '#001a0e', muted: '#00bb66' },
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map(c => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
    .reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0)
}
const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

function destinationOptions() {
  const groups = new Map()
  for (const d of DESTINATIONS) {
    if (!groups.has(d.group)) groups.set(d.group, [])
    groups.get(d.group).push(d)
  }
  return [...groups].map(([group, list]) => `<optgroup label="${esc(group)}">${list.map(d => `<option value="${esc(d.value)}">${esc(d.label)}</option>`).join('')}</optgroup>`).join('')
}

// Global settings of the site (Firestore settings/web): default landing page,
// a 4-hour broadcast of theme/font/language and a 1-hour kiosk lock.
export function mountWebSettings(root, opts) {
  const { firebaseApp, signIn, onHome = null } = opts
  const auth = getAuth(firebaseApp)
  const webRef = doc(getFirestore(firebaseApp), 'settings', 'web')

  root.classList.add('ws', 'nt', 'no-katex')
  root.innerHTML = `
    <div class="nt-gate" hidden>
      <div class="nt-gate__card">
        <span class="nt-gate__icon">${icon('sliders')}</span>
        <h2 data-t="gateTitle"></h2>
        <p data-t="gateDesc"></p>
        <p class="nt-gate__error" data-gate-error hidden data-t="unauthorized"></p>
        <p class="nt-gate__loading" data-gate-loading data-t="loading"></p>
        <button class="nt-btn nt-btn--light" data-act="signin" hidden>${GOOGLE}<span data-t="signIn"></span></button>
        ${onHome ? `<button class="nt-btn" data-act="home" data-gate-home hidden>${icon('apps')}<span data-t="spaceMenu"></span></button>` : ''}
      </div>
    </div>
    <div class="ws-shell" hidden>
      <header class="ws-head" data-topbar>
        ${onHome ? `<button class="nt-icon" data-act="home" data-t-title="apps">${icon('apps')}</button>` : ''}
        <h1 class="ws-title nt-status-text" data-t="title"></h1>
      </header>
      <div class="ws-scroll">
        <div class="ws-grid">
          <section class="ws-card">
            <h2 data-t="landingTitle"></h2>
            <p class="ws-desc" data-t="landingDesc"></p>
            <select class="nt-input ws-select" data-landing>${destinationOptions()}</select>
            <p class="ws-feedback" data-landing-feedback hidden></p>
          </section>

          <section class="ws-card">
            <h2 data-t="kioskTitle"></h2>
            <p class="ws-desc" data-t="kioskDesc"></p>
            <label class="ws-field"><span data-t="destination"></span><select class="nt-input ws-select" data-kiosk>${destinationOptions()}</select></label>
            <p class="ws-status ws-status--warn" data-kiosk-status hidden><i></i><span data-t="restricted"></span><b data-kiosk-timer></b></p>
            <div class="ws-actions">
              <button class="nt-btn" data-act="kiosk-release" data-t="release"></button>
              <button class="nt-btn nt-btn--primary" data-act="kiosk-activate" data-t="activate"></button>
            </div>
          </section>

          <section class="ws-card ws-card--wide">
            <h2 data-t="webTitle"></h2>
            <p class="ws-desc" data-t="webDesc"></p>
            <div class="ws-row">
              <label class="ws-field"><span data-t="theme"></span>
                <select class="nt-input ws-select" data-theme>
                  <option value="" data-t="none"></option>
                  <option value="system" data-t="system"></option>
                  <option value="light" data-t="light"></option>
                  <option value="dark" data-t="dark"></option>
                  <option value="customizable" data-t="custom"></option>
                </select>
              </label>
              <label class="ws-field"><span data-t="font"></span>
                <select class="nt-input ws-select" data-font>
                  <option value="" data-t="none"></option>
                  ${FONTS.map(([v, name]) => `<option value="${v}"${name ? '' : ' data-t="default"'}>${name ?? ''}</option>`).join('')}
                </select>
              </label>
              <label class="ws-field"><span data-t="lang"></span>
                <select class="nt-input ws-select" data-lang>
                  <option value="" data-t="none"></option>
                  <option value="en">English</option>
                  <option value="es">Español</option>
                </select>
              </label>
            </div>
            <div class="ws-custom" data-custom hidden>
              <div class="ws-colors">
                ${COLORS.map(c => `<label class="ws-color"><input type="color" data-color="${c}"><span data-t="${c === 'bg' ? 'background' : c}"></span><code data-hex="${c}"></code></label>`).join('')}
              </div>
              <div class="ws-presets"><span data-t="presets"></span>${Object.keys(PRESETS).map(p => `<button class="nt-btn ws-chip" data-preset="${p}"></button>`).join('')}</div>
              <div class="ws-preview" data-preview>
                <small data-t="preview"></small>
                <strong data-t="previewTitle"></strong>
                <p><span data-t="previewBody"></span> <em data-t="previewMuted"></em></p>
                <span class="ws-preview__btn" data-t="previewButton"></span>
              </div>
              <div class="ws-warnings" data-warnings></div>
            </div>
            <p class="ws-status" data-web-status hidden><i></i><span data-t="applying"></span><b data-web-timer></b></p>
            <div class="ws-actions">
              <button class="nt-btn" data-act="web-clear" data-t="remove"></button>
              <button class="nt-btn nt-btn--primary" data-act="web-apply" data-t="apply"></button>
            </div>
          </section>
        </div>
      </div>
    </div>
    <div class="nt-toast" data-toast hidden></div>
  `

  const $ = sel => root.querySelector(sel)
  const els = {
    gate: $('.nt-gate'),
    shell: $('.ws-shell'),
    landing: $('[data-landing]'),
    landingFeedback: $('[data-landing-feedback]'),
    theme: $('[data-theme]'),
    font: $('[data-font]'),
    lang: $('[data-lang]'),
    custom: $('[data-custom]'),
    preview: $('[data-preview]'),
    warnings: $('[data-warnings]'),
    webStatus: $('[data-web-status]'),
    webTimer: $('[data-web-timer]'),
    kiosk: $('[data-kiosk]'),
    kioskStatus: $('[data-kiosk-status]'),
    kioskTimer: $('[data-kiosk-timer]'),
    toast: $('[data-toast]'),
  }
  const colorInputs = Object.fromEntries(COLORS.map(c => [c, $(`[data-color="${c}"]`)]))

  function applyLabels() {
    root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
    root.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', t(el.dataset.tTitle)) })
    const names = t('presetNames')
    root.querySelectorAll('[data-preset]').forEach(el => { el.textContent = names[el.dataset.preset] ?? el.dataset.preset })
    syncColors()
  }

  let toastTimer = 0
  function toast(msg) {
    els.toast.textContent = msg
    els.toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { els.toast.hidden = true }, 2400)
  }

  const write = fields => setDoc(webRef, fields, { merge: true })
  const attempt = promise => promise.then(() => true, () => { toast(t('saveError')); return false })

  // ---------- custom colors ----------
  function syncColors() {
    for (const c of COLORS) {
      $(`[data-hex="${c}"]`).textContent = colorInputs[c].value
      els.preview.style.setProperty(`--pv-${c}`, colorInputs[c].value)
    }
    const v = Object.fromEntries(COLORS.map(c => [c, colorInputs[c].value]))
    const checks = [['warnTextBg', v.text, v.bg, 4.5], ['warnPrimaryBg', v.primary, v.bg, 3], ['warnTextPrimary', v.text, v.primary, 4.5]]
    els.warnings.innerHTML = checks.filter(([, a, b, min]) => contrast(a, b) < min).map(([key]) => `<span>${esc(t(key))}</span>`).join('')
  }

  function loadColors(colors) {
    for (const c of COLORS) colorInputs[c].value = colors[c] ?? DEFAULT_COLORS[c]
    syncColors()
  }

  function toggleCustom() { els.custom.hidden = els.theme.value !== 'customizable' }

  // ---------- live state ----------
  const timers = { web: 0, kiosk: 0 }
  function countdown(key, appliedAt, ttl, timerEl, statusEl) {
    clearInterval(timers[key])
    const tick = () => {
      const left = appliedAt + ttl - Date.now()
      timerEl.textContent = fmtCountdown(left)
      if (left <= 0) { clearInterval(timers[key]); statusEl.hidden = true }
    }
    tick()
    timers[key] = setInterval(tick, 1000)
  }

  function render(web) {
    if (web?.defaultLanding) els.landing.value = web.defaultLanding
    const b = broadcastActive(web) ? web.broadcast : null
    els.webStatus.hidden = !b
    clearInterval(timers.web)
    if (b) {
      els.theme.value = b.theme ?? ''
      if (b.theme === 'customizable' && b.customColors) loadColors(b.customColors)
      els.font.value = b.font === '' ? '__default' : (b.font ?? '')
      els.lang.value = b.lang ?? ''
      countdown('web', b.appliedAt, BROADCAST_TTL, els.webTimer, els.webStatus)
    }
    toggleCustom()
    const lock = lockActive(web) ? web.lock : null
    els.kioskStatus.hidden = !lock
    clearInterval(timers.kiosk)
    if (lock) {
      if (lock.path) els.kiosk.value = lock.path
      countdown('kiosk', lock.appliedAt, LOCK_TTL, els.kioskTimer, els.kioskStatus)
    }
  }

  // ---------- events ----------
  els.theme.addEventListener('change', () => {
    toggleCustom()
    if (els.theme.value === 'customizable') loadColors(DEFAULT_COLORS)
  })
  Object.values(colorInputs).forEach(el => el.addEventListener('input', syncColors))

  els.landing.addEventListener('change', async () => {
    const ok = await attempt(write({ defaultLanding: els.landing.value }))
    els.landingFeedback.textContent = t(ok ? 'saved' : 'saveError')
    els.landingFeedback.hidden = false
    setTimeout(() => { els.landingFeedback.hidden = true }, 2400)
  })

  root.addEventListener('click', e => {
    const preset = e.target.closest('[data-preset]')
    if (preset) { loadColors(PRESETS[preset.dataset.preset]); return }
    const b = e.target.closest('[data-act]')
    if (!b) return
    switch (b.dataset.act) {
      case 'home': onHome?.(); break
      case 'signin': signIn?.(); break
      case 'web-apply': {
        const fields = {}
        if (els.theme.value === 'customizable') {
          fields.theme = 'customizable'
          fields.customColors = Object.fromEntries(COLORS.map(c => [c, colorInputs[c].value]))
        } else if (els.theme.value) fields.theme = els.theme.value
        if (els.font.value) fields.font = els.font.value === '__default' ? '' : els.font.value
        if (els.lang.value) fields.lang = els.lang.value
        attempt(write({ broadcast: Object.keys(fields).length ? { ...fields, appliedAt: Date.now() } : null }))
        break
      }
      case 'web-clear': attempt(write({ broadcast: null })); break
      case 'kiosk-activate': attempt(write({ lock: { path: els.kiosk.value, appliedAt: Date.now() } })); break
      case 'kiosk-release': attempt(write({ lock: null })); break
    }
  })

  const onLang = () => applyLabels()
  window.addEventListener('langchanged', onLang)

  // ---------- session ----------
  let unsubWeb = null
  function showGate(kind) {
    els.shell.hidden = true
    els.gate.hidden = false
    $('[data-gate-loading]').hidden = kind !== 'loading'
    $('[data-gate-error]').hidden = kind !== 'unauthorized'
    $('[data-act="signin"]').hidden = kind !== 'signedout'
    const gateHome = $('[data-gate-home]')
    if (gateHome) gateHome.hidden = kind !== 'unauthorized'
  }

  function start() {
    els.gate.hidden = true
    els.shell.hidden = false
    if (unsubWeb) return
    root.dataset.status = 'loading'
    unsubWeb = onSnapshot(webRef, snap => {
      root.dataset.status = 'synced'
      render(snap.exists() ? snap.data() : null)
    }, () => { root.dataset.status = 'error' })
  }

  function stop() {
    unsubWeb?.()
    unsubWeb = null
  }

  applyLabels()
  loadColors(DEFAULT_COLORS)
  let cached = null
  try { cached = JSON.parse(localStorage.getItem(LS_USER)) } catch {}
  if (cached && isAllowed(cached)) start()
  else showGate('loading')

  const unsubAuth = onAuthStateChanged(auth, user => {
    if (!user || !isAllowed(user)) {
      stop()
      try { localStorage.removeItem(LS_USER) } catch {}
      showGate(user ? 'unauthorized' : 'signedout')
      return
    }
    try { localStorage.setItem(LS_USER, JSON.stringify({ email: user.email })) } catch {}
    start()
  })

  return {
    back: () => false,
    flush() {},
    destroy() {
      stop()
      unsubAuth()
      clearInterval(timers.web)
      clearInterval(timers.kiosk)
      window.removeEventListener('langchanged', onLang)
    },
  }
}
