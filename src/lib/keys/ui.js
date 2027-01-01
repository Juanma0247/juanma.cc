import { newPhrase, readPhrase } from './crypto.js'
import { newPassword } from './generator.js'
import { icon, GOOGLE } from './icons.js'
import { newSecretKey } from './kit.js'
import { t, tError, currentLang } from './i18n.js'
import { vaultParts } from './vault-ui.js'

// Without use, and with its page out of sight (enough to paste what was copied).
const IDLE = { quick: 5 * 60000, vault: 2 * 60000 }
const AWAY = 30000
// Copying a code to paper by hand takes a while.
const WRITING = 15 * 60000
const REVEAL = 20000
const WORDS = 5
const KINDS = ['user', 'secret', 'url', 'text']
const KIND_ICON = { user: 'user', secret: 'key', url: 'link', text: 'note' }
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const plain = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const day = ms => new Date(ms).toLocaleDateString(currentLang(), { day: 'numeric', month: 'short', year: 'numeric' })
const webUrl = v => { const s = String(v).trim(); return /^https?:\/\//i.test(s) ? s : `https://${s}` }

// Interface of Keys: the Llavero (`quick`, keychain.js) and the Vault
// (`vault`, vault.js), one at a time. Both give the same contents to show, so
// `keychain` is whichever is on screen. `host` is what each platform supplies:
//   name          how this device is called in the list of devices
//   signIn, signOut, home
//   supported()   whether there is a fingerprint reader it can use
//   copy(text, secret)  clipboard; a secret is cleared after 30 s
//   print, saveFile     null where they do not exist
//   maskWithType  true where a password field is safe to use as such
//   present()     whether the person is in front of this page (optional)
export function mountKeys(root, { keychain: quick, vault, host }) {
  let keychain = quick
  const state = { tab: 'quick', vPaper: false, user: undefined, screen: null, wizard: null, error: '', busy: false, current: null, body: null, edit: null, query: '', last: Date.now(), greet: host.arrival === 'approve' ? 'later' : 'now' }
  const now = { reveal: 0, toast: 0 }

  root.classList.add('ky', 'nt')
  root.dataset.view = 'list'
  root.innerHTML = `
    <div class="nt-gate ky-gate">
      <div class="ky-top" data-topbar><button class="nt-icon" data-act="home" data-title="apps">${icon('apps')}</button></div>
      <div class="ky-tabs" role="tablist" data-tabs></div>
      <form class="nt-gate__card ky-card" data-card autocomplete="off"></form>
    </div>
    <div class="nt-shell" hidden>
      <aside class="nt-side">
        <div class="nt-side__head">
          <div class="nt-side__row">
            <button class="nt-icon nt-side__apps" data-act="home" data-title="apps">${icon('apps')}</button>
            <h1 class="nt-side__title nt-status-text">Keys</h1>
            <button class="nt-icon" data-act="new" data-title="newEntry">${icon('plus')}</button>
            <button class="nt-icon" data-act="lock" data-title="lock">${icon('lock')}</button>
            <button class="nt-icon" data-act="menu" data-title="more">${icon('more')}</button>
          </div>
          <div class="ky-tabs" role="tablist" data-tabs></div>
          <label class="nt-search">${icon('search')}<input type="text" data-search autocomplete="off" spellcheck="false" /><button class="nt-search__clear" type="button" data-act="clear" data-title="clear" hidden>${icon('x')}</button></label>
          <p class="ky-notice" data-notice hidden></p>
        </div>
        <div class="ky-list" data-list></div>
      </aside>
      <section class="nt-main">
        <div class="nt-bar">
          <button class="nt-icon nt-bar__back" data-act="back" data-title="back">${icon('chevronLeft')}</button>
          <div class="nt-crumbs" data-crumbs></div>
          <div class="ky-actions" data-actions></div>
        </div>
        <div class="nt-scroll"><div class="nt-doc ky-doc" data-doc></div></div>
      </section>
    </div>
    <div class="ky-scrim" data-act="close-menu" hidden></div>
    <div class="nt-menu ky-menu" data-menu role="menu" hidden></div>
    <dialog class="nt-dialog ky-dialog" data-dialog></dialog>
    <div class="nt-toast" role="status" data-toast hidden></div>
    <div class="ky-print" data-print aria-hidden="true"></div>`

  const $ = sel => root.querySelector(sel)
  const els = Object.fromEntries(['card', 'list', 'notice', 'crumbs', 'actions', 'doc', 'menu', 'dialog', 'toast', 'print', 'search'].map(k => [k, $(`[data-${k}]`)]))
  els.gate = $('.nt-gate')
  els.shell = $('.nt-shell')
  els.scrim = $('.ky-scrim')

  function labels() {
    root.querySelectorAll('[data-title]').forEach(el => { el.title = t(el.dataset.title); el.setAttribute('aria-label', t(el.dataset.title)) })
    els.search.placeholder = t('search')
    renderTabs()
  }
  function renderTabs() {
    const html = [['quick', 'quick', 'key'], ['vault', 'vault', 'vault']].map(([id, text, ic]) => `<button type="button" role="tab" data-act="tab" data-tab="${id}" aria-selected="${state.tab === id}">${icon(ic)}<span>${esc(t(text))}</span></button>`).join('')
    root.querySelectorAll('[data-tabs]').forEach(el => { el.innerHTML = html })
  }

  function toast(msg) {
    els.toast.textContent = msg
    els.toast.hidden = false
    clearTimeout(now.toast)
    now.toast = setTimeout(() => { els.toast.hidden = true }, 3200)
  }

  // ---------- before opening ----------
  const button = (act, text, { ic = '', primary = false, disabled = false } = {}) =>
    `<button type="${primary ? 'submit' : 'button'}" class="nt-btn${primary ? ' nt-btn--primary' : ''}" data-act="${act}"${disabled ? ' disabled' : ''}>${ic}<span>${esc(t(text))}</span></button>`
  const field = (name, label, { value = '', area = false, hidden = false } = {}) => `
    <label class="nt-dialog__label ky-field"><span>${esc(label)}</span>
      ${area
        ? `<textarea class="nt-input ky-area" name="${name}" rows="2" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(value)}</textarea>`
        : `<input class="nt-input${hidden ? ' ky-secret' : ''}" name="${name}" value="${esc(value)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />`}
    </label>`

  const SCREENS = {
    loading: () => ({ ic: 'key', title: t('title'), body: `<p class="nt-gate__loading">${esc(t('loading'))}</p>` }),
    signin: () => ({
      ic: 'key', title: t('signInTitle'), body: `<p>${esc(t('signInDesc'))}</p>`,
      actions: `<button type="submit" class="nt-btn nt-btn--light" data-act="signin">${GOOGLE}<span>${esc(t('signIn'))}</span></button>`,
    }),
    unauthorized: () => ({ ic: 'lock', title: t('title'), body: `<p>${esc(t('unauthorized'))}</p>`, actions: button('signout', 'signOut') }),
    unsupported: () => ({ ic: 'finger', title: t('noDevice'), body: `<p>${esc(t('noDeviceDesc'))}</p>` }),
    wait: () => ({ ic: 'lock', title: t('waitTitle'), body: `<p>${esc(keychain.warning && keychain.warning !== 'server' ? t('noServer', { code: keychain.warning }) : t('waitDesc'))}</p>` }),
    new: () => ({ ic: 'key', title: t('newTitle'), body: `<p>${esc(t('newDesc'))}</p><p class="ky-warn">${esc(t('newWarn'))}</p>`, actions: button('wizard', 'start', { primary: true }) }),
    enroll: () => ({
      ic: 'finger', title: t('enrollTitle'), body: `<p>${esc(t('enrollDesc'))}</p>${field('phrase', t('phrase'), { area: true })}${field('code', t('code'), { area: true })}`,
      actions: button('enroll', 'register', { ic: icon('finger'), primary: true }),
    }),
    locked: () => (state.greet === 'now' || state.asking
      ? { ic: 'finger', title: t('touchTitle'), foot: button('again', 'again') }
      : { ic: 'lock', title: t('lockedTitle'), actions: button('unlock', 'unlock', { ic: icon('finger'), primary: true }), foot: button('again', 'again') }),
    phrase: () => ({ ic: 'lock', title: t('dueTitle'), body: `<p>${esc(t('dueDesc'))}</p>${field('phrase', t('phrase'), { area: true })}`, actions: button('unlock-phrase', 'open', { ic: icon('finger'), primary: true }), foot: button('again', 'again') }),
    'phrase-show': w => ({
      ic: 'key', title: t('phraseTitle'), body: `<p>${esc(t('phraseDesc', { n: t(`count.${w.words}`) }))}</p><ol class="ky-words${w.words > 5 ? ' is-many' : ''}">${w.phrase.split(' ').map(word => `<li>${esc(word)}</li>`).join('')}</ol>`,
      actions: button('another', 'another') + button('wizard-next', 'next', { primary: true }),
    }),
    'phrase-check': () => ({ ic: 'key', title: t('phraseCheck'), body: `<p>${esc(t('phraseCheckDesc'))}</p>${field('phrase', t('phrase'), { area: true })}`, actions: button('wizard-back', 'back') + button('wizard-next', 'next', { primary: true }) }),
    'paper-show': w => ({
      ic: 'paper', title: t(w.titles[w.paper]),
      body: `<p>${esc(t('paperDesc'))}</p><ol class="ky-code">${w.codes[w.paper].split('-').map(g => `<li>${esc(g)}</li>`).join('')}</ol><p class="ky-small">${esc(t(w.alone))}</p>`,
      actions: (host.print ? button('print', 'print', { ic: icon('print') }) : '') + button('wizard-next', 'next', { primary: true }),
    }),
    'paper-check': w => ({
      ic: 'paper', title: t('paperCheck'), body: `<p>${esc(t('paperCheckDesc'))}</p><div class="ky-pair">${w.ask.map((g, i) => field(`g${i}`, t('group', { n: g + 1 }))).join('')}</div>`,
      actions: button('wizard-back', 'back') + button('wizard-next', 'next', { primary: true }),
    }),
    finger: () => ({ ic: 'finger', title: t('fingerTitle'), body: `<p>${esc(t('fingerDesc'))}</p>`, actions: button('wizard-back', 'back') + button('wizard-next', 'register', { ic: icon('finger'), primary: true }) }),
  }

  function screenFor() {
    if (state.wizard) return state.wizard.steps[state.wizard.at]
    if (state.user === undefined) return 'loading'
    if (state.tab === 'vault') return parts.screen()
    if (state.user === null) return keychain.me && !host.online() ? keychain.status : 'signin'
    if (state.user === false) return 'unauthorized'
    if (state.supported === false) return 'unsupported'
    if (state.supported === undefined) return 'loading'
    const s = keychain.status
    return s === 'wait' && host.online() && !keychain.warning ? 'loading' : s
  }

  function renderGate(force = false) {
    const id = screenFor()
    const open = id === 'open'
    els.gate.hidden = open
    els.shell.hidden = !open
    if (open) { state.screen = id; return }
    els.gate.classList.toggle('is-alone', !!state.wizard || ['loading', 'v-wait', 'v-number', 'v-again'].includes(id))
    if (id === state.screen && !force) return
    state.screen = id
    // From here it is up to the phone, and it can be cancelled.
    if (['v-wait', 'v-number'].includes(id)) busy(false)
    if (state.wizard) state.wizard.paper = +(id.split('/')[1] ?? 0)
    const s = (SCREENS[id.split('/')[0]] ?? parts.SCREENS[id])(state.wizard)
    els.card.innerHTML = `
      <span class="nt-gate__icon">${icon(s.ic)}</span>
      <h2>${esc(s.title)}</h2>
      ${s.body ?? ''}
      <p class="nt-gate__error" role="alert" data-error ${state.error ? '' : 'hidden'}>${esc(state.error)}</p>
      <div class="ky-buttons">${s.actions ?? ''}${state.wizard?.cancel ? button('wizard-cancel', 'cancel') : ''}</div>
      ${s.foot ? `<div class="ky-foot">${s.foot}</div>` : ''}`
    if (matchMedia('(pointer: fine)').matches) els.card.querySelector('textarea, input')?.focus()
  }

  function fail(err, wrong = 'wrong') {
    const code = err?.code ?? 'other'
    if (!err?.code) console.error(err)
    state.error = code === 'wrong' ? tError(wrong) : tError(code)
    const box = els.card.querySelector('[data-error]')
    if (els.gate.hidden || !box) toast(state.error)
    else { box.textContent = state.error; box.hidden = false }
  }

  function busy(on) {
    state.busy = on
    els.card.classList.toggle('is-busy', on)
  }

  // Runs one step of the gate with its buttons off.
  let current = null
  async function step(run, wrong) {
    if (state.busy) return
    const me = current = {}
    busy(true)
    state.error = ''
    const box = els.card.querySelector('[data-error]')
    if (box) box.hidden = true
    const main = els.card.querySelector('.nt-btn--primary span')
    const before = main?.textContent
    if (main) main.textContent = t('working')
    // Lets the page paint before Argon2id takes the thread for a second.
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))
    try { await run() } catch (err) {
      if (main?.isConnected) main.textContent = before
      // Cancelled by hand, or another step took its place.
      if (me !== current || err?.code === 'cancelled') return
      busy(false)
      const changed = screenFor() !== state.screen
      if (changed) { state.error = tError(err?.code ?? 'other'); renderGate(true) } else fail(err, wrong)
    }
    if (me !== current) return
    busy(false)
    render()
  }

  // The fingerprint is asked by itself once per arrival: on entering, and on
  // coming back to a page that closed on its own. `greet` is 'now' when it is
  // due, 'later' while nobody is there, and null once asked, so refusing it
  // does not ask again. Closing by hand waits for the button or for a return.
  const present = host.present ?? (() => !document.hidden && document.hasFocus())
  async function greet() {
    if (state.greet !== 'now' || state.screen !== 'locked' || state.busy || els.dialog.open || !present()) return
    state.greet = null
    await unlock()
  }
  async function unlock() {
    if (state.busy) return
    state.asking = true
    renderGate(true)
    await step(async () => {
      try { await keychain.unlock() } finally { state.asking = false }
    })
    if (state.screen === 'locked') renderGate(true)
  }
  const returned = () => {
    if (state.greet === 'later') { state.greet = 'now'; if (state.screen === 'locked') renderGate(true) }
    greet()
  }

  const formValue = name => els.card.elements[name]?.value ?? ''

  // ---------- creating the space or changing the phrase ----------
  // A wizard: its `steps`, what it shows (`phrase`, `codes` with the `titles` of
  // each) and `finish(wizard)`, which runs after the last one.
  async function startWizard(mode, newPaper = true) {
    const code = newPaper ? await newSecretKey() : null
    state.wizard = {
      at: 0, words: WORDS, phrase: newPhrase(WORDS), codes: [code], titles: ['paperTitle'], alone: 'paperAlone', print: 'paperKit', cancel: mode === 'change',
      steps: ['phrase-show', 'phrase-check', ...(newPaper ? ['paper-show', 'paper-check'] : []), 'finger'],
      finish: w => (mode === 'create' ? quick.create({ phrase: w.phrase, code, name: host.name }) : quick.changePhrase(w.phrase, code)),
      said: mode === 'change' ? 'changed' : null,
    }
    state.error = ''
    renderGate(true)
  }

  function wizardNext() {
    const w = state.wizard
    const here = w.steps[w.at].split('/')[0]
    const refuse = key => { state.error = t(key); renderGate(true) }
    if (here === 'phrase-check') {
      let typed = ''
      try { typed = readPhrase(formValue('phrase')) } catch (err) { fail(err); return }
      if (typed !== w.phrase) { w.at--; refuse('phraseMismatch'); return }
    }
    if (here === 'paper-show') {
      const total = w.codes[w.paper].split('-').length - 1
      const first = crypto.getRandomValues(new Uint32Array(1))[0] % total
      w.ask = [first, (first + 1 + crypto.getRandomValues(new Uint32Array(1))[0] % (total - 1)) % total].sort((a, b) => a - b)
    }
    if (here === 'paper-check') {
      const groups = w.codes[w.paper].split('-')
      const clean = s => s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
      if (w.ask.some((g, i) => clean(formValue(`g${i}`)) !== groups[g])) { fail({ code: 'group' }); els.card.querySelector('[data-error]').textContent = t('groupMismatch'); return }
    }
    if (w.at === w.steps.length - 1) {
      step(async () => {
        await w.finish(w)
        state.wizard = null
        els.print.innerHTML = ''
        if (w.said) toast(t(w.said))
      })
      return
    }
    state.error = ''
    w.at++
    renderGate(true)
  }

  function printPaper() {
    const w = state.wizard
    els.print.innerHTML = `
      <h1>Keys · ${esc(w.codes.length > 1 ? t(w.print, { n: w.paper + 1 }) : t(w.print))}</h1>
      <p>${esc(new Date().toLocaleDateString(currentLang(), { dateStyle: 'long' }))}</p>
      <ol>${w.codes[w.paper].split('-').map(g => `<li>${esc(g)}</li>`).join('')}</ol>
      <p>${esc(t(w.alone))}</p>`
    host.print()
  }

  // ---------- list ----------
  function renderList() {
    const all = keychain.list()
    const words = plain(state.query).split(/\s+/).filter(Boolean)
    const hits = all.filter(i => { const text = plain(`${i.title} ${i.folder}`); return words.every(w => text.includes(w)) })
    $('[data-act="clear"]').hidden = !state.query
    if (!hits.length) { els.list.innerHTML = `<p class="ky-empty">${esc(t(all.length ? 'noHits' : 'empty'))}</p>`; return }
    const groups = Map.groupBy(hits, i => i.folder || '')
    const names = [...groups.keys()].sort((a, b) => (a === '') - (b === '') || collator.compare(a, b))
    els.list.innerHTML = names.map(name => `
      ${names.length > 1 || name ? `<h2 class="ky-group">${icon('folder')}<span>${esc(name || t('noFolder'))}</span></h2>` : ''}
      ${groups.get(name).sort((a, b) => !!b.pin - !!a.pin || collator.compare(a.title, b.title)).map(i => `
        <button class="nt-row ky-row${i.id === state.current ? ' is-active' : ''}" data-id="${esc(i.id)}">
          ${icon('key', 'nt-row__icon')}<span class="nt-row__title">${esc(i.title || t('untitled'))}</span>${i.pin ? icon('pin', 'nt-row__pin') : ''}
        </button>`).join('')}`).join('')
  }

  function renderNotice() {
    const text = state.tab === 'vault' ? parts.notice() : keychain.warning === 'server' ? t('serverBad') : keychain.readOnly ? t('offline') : ''
    els.notice.textContent = text
    if (state.tab === 'vault' && vault.canRegister) els.notice.insertAdjacentHTML('beforeend', `<button type="button" class="nt-btn ky-sm" data-act="v-register">${esc(t('vRegister'))}</button>`)
    els.notice.hidden = !text
    $('[data-act="new"]').hidden = state.tab === 'vault' && vault.readOnly
    els.notice.classList.toggle('is-bad', keychain.warning === 'server')
    root.dataset.status = keychain.warning === 'server' ? 'error' : keychain.readOnly && state.tab === 'quick' ? 'offline' : state.saving ? 'saving' : 'synced'
  }

  // ---------- one entry ----------
  const meta = id => keychain.list().find(i => i.id === id)
  const actionBtn = (act, title, ic) => `<button class="nt-icon" data-act="${act}" title="${esc(t(title))}" aria-label="${esc(t(title))}">${icon(ic)}</button>`

  async function openEntry(id) {
    if (!await leaveEdit()) return
    state.current = id
    state.body = null
    try { state.body = await keychain.read(id) } catch (err) { fail(err); state.current = null }
    state.shown = `${id}/${meta(id)?.rev}`
    root.dataset.view = state.current ? 'note' : 'list'
    renderList()
    renderEntry()
  }

  function renderEntry() {
    clearTimeout(now.reveal)
    const item = state.current && meta(state.current)
    if (!item || !state.body) {
      els.crumbs.innerHTML = ''
      els.actions.innerHTML = ''
      els.doc.innerHTML = `<p class="ky-empty ky-empty--main">${esc(t(state.tab === 'vault' && vault.readOnly ? 'pickOnly' : 'pick'))}</p>`
      return
    }
    els.crumbs.innerHTML = item.folder ? `<span class="nt-crumbs__group">${esc(item.folder)}</span>` : ''
    els.actions.innerHTML = keychain.readOnly ? '' : actionBtn('pin', item.pin ? 'unpin' : 'pin', item.pin ? 'pinOff' : 'pin') + actionBtn('edit', 'edit', 'edit') + actionBtn('remove', 'remove', 'trash')
    const { fields = [], note = '' } = state.body
    els.doc.innerHTML = `
      <h2 class="ky-title">${esc(item.title || t('untitled'))}</h2>
      <p class="nt-meta">${esc(t('updated', { date: day(item.updated) }))}</p>
      <div class="ky-fields">${fields.map((f, i) => `
        <div class="ky-item">
          ${icon(KIND_ICON[f.k] ?? 'note')}
          <span class="ky-item__text"><small>${esc(f.label || t(f.k))}</small><b data-value="${i}">${f.k === 'secret' ? '••••••••••' : esc(f.value)}</b></span>
          ${f.k === 'secret' ? `<button class="nt-icon" data-act="reveal" data-i="${i}" title="${esc(t('show'))}" aria-label="${esc(t('show'))}">${icon('eye')}</button>` : ''}
          ${f.k === 'url' ? `<a class="nt-icon" href="${esc(webUrl(f.value))}" target="_blank" rel="noopener noreferrer" title="${esc(t('openLink'))}" aria-label="${esc(t('openLink'))}">${icon('external')}</a>` : ''}
          <button class="nt-icon" data-act="copy" data-i="${i}" title="${esc(t('copy'))}" aria-label="${esc(t('copy'))}">${icon('copy')}</button>
        </div>`).join('')}</div>
      <div class="nt-read ky-note"></div>`
    if (note) {
      const box = els.doc.querySelector('.ky-note')
      const id = state.current
      import('./note.js').then(({ showNote }) => {
        if (box.isConnected && id === state.current) showNote(box, note, { resolve: name => keychain.list().find(i => i.title === name)?.id, open: openEntry })
      })
    }
  }

  // One value at a time, and only for a while.
  function reveal(i) {
    clearTimeout(now.reveal)
    const target = els.doc.querySelector(`[data-value="${i}"]`)
    const showing = target.classList.contains('is-shown')
    els.doc.querySelectorAll('.is-shown').forEach(el => { el.classList.remove('is-shown'); el.textContent = '••••••••••' })
    els.doc.querySelectorAll('[data-act="reveal"]').forEach(b => { b.innerHTML = icon('eye') })
    if (showing) return
    target.textContent = state.body.fields[i].value
    target.classList.add('is-shown')
    els.doc.querySelector(`[data-act="reveal"][data-i="${i}"]`).innerHTML = icon('eyeOff')
    now.reveal = setTimeout(() => { if (target.isConnected && target.classList.contains('is-shown')) reveal(i) }, REVEAL)
  }

  async function copyField(i) {
    const f = state.body.fields[i]
    try { await host.copy(f.value, f.k === 'secret'); toast(t(f.k === 'secret' ? 'copied' : 'copiedPlain')) } catch (err) { console.warn(err); toast(t('copyFailed')) }
  }

  // ---------- editing ----------
  const secretAttrs = () => (host.maskWithType ? 'type="password"' : 'type="text"')
  const fieldRow = (f, i) => `
    <div class="ky-edit" data-row="${i}">
      ${icon(KIND_ICON[f.k])}
      <div class="ky-edit__in">
        <input class="nt-input ky-edit__label" data-f="label" value="${esc(f.label)}" placeholder="${esc(t(f.k))}" aria-label="${esc(t('label'))}" autocomplete="off" />
        <input class="nt-input${f.k === 'secret' ? ' ky-secret' : ''}" data-f="value" ${f.k === 'secret' ? secretAttrs() : `type="text"${f.k === 'url' ? ' inputmode="url"' : ''}`} value="${esc(f.value)}" aria-label="${esc(f.label || t(f.k))}" placeholder="${esc(t('value'))}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" />
      </div>
      ${f.k === 'secret' ? `<button class="nt-icon" type="button" data-act="peek" title="${esc(t('show'))}" aria-label="${esc(t('show'))}">${icon('eye')}</button><button class="nt-icon" type="button" data-act="generate" title="${esc(t('generate'))}" aria-label="${esc(t('generate'))}">${icon('dice')}</button>` : ''}
      <button class="nt-icon" type="button" data-act="drop" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}">${icon('x')}</button>
    </div>`

  async function startEdit(id) {
    if (state.edit || keychain.readOnly) { if (keychain.readOnly) toast(tError(state.tab === 'vault' ? 'read-only' : 'offline')); return }
    const item = id ? meta(id) : { title: '', folder: '' }
    const body = id ? state.body : { fields: KINDS.slice(0, 3).map(k => ({ k, label: '', value: '' })), note: '' }
    const edit = state.edit = { id, item, fields: structuredClone(body.fields ?? []), noteText: body.note ?? '', note: null, dirty: false }
    if (!id) state.current = null
    root.dataset.view = 'note'
    els.crumbs.innerHTML = `<span class="nt-crumbs__title">${esc(t(id ? 'edit' : 'newEntry'))}</span>`
    els.actions.innerHTML = `<button class="nt-btn nt-btn--ghost ky-sm" data-act="cancel-edit">${esc(t('cancel'))}</button><button class="nt-btn nt-btn--primary ky-sm" data-act="save">${esc(t('save'))}</button>`
    const folders = [...new Set(keychain.list().map(i => i.folder).filter(Boolean))].sort(collator.compare)
    els.doc.innerHTML = `
      <input class="nt-title" data-title-in value="${esc(item.title)}" placeholder="${esc(t('name'))}" aria-label="${esc(t('name'))}" autocomplete="off" spellcheck="false" />
      <label class="ky-folder">${icon('folder')}<input class="nt-input" data-folder-in list="ky-folders" value="${esc(item.folder)}" placeholder="${esc(t('folder'))}" aria-label="${esc(t('folder'))}" autocomplete="off" /></label>
      <datalist id="ky-folders">${folders.map(f => `<option value="${esc(f)}"></option>`).join('')}</datalist>
      <div class="ky-edits" data-rows></div>
      <div class="ky-add"><span>${esc(t('addField'))}</span>${KINDS.map(k => `<button type="button" class="nt-chip" data-act="add" data-k="${k}">${icon(KIND_ICON[k])}<span>${esc(t(k))}</span></button>`).join('')}</div>
      <div class="nt-editor ky-note" data-note></div>`
    renderRows()
    if (!id) els.doc.querySelector('[data-title-in]').focus()
    renderList()
    const { editNote } = await import('./note.js')
    if (state.edit !== edit) return
    edit.note = editNote(els.doc.querySelector('[data-note]'), edit.noteText, {
      placeholder: t('note'), titles: () => keychain.list().map(i => i.title), onChange: () => { edit.dirty = true },
    })
  }

  const renderRows = () => { els.doc.querySelector('[data-rows]').innerHTML = state.edit.fields.map(fieldRow).join('') }

  function readEdit() {
    const e = state.edit
    return {
      meta: { title: els.doc.querySelector('[data-title-in]').value.trim() || t('untitled'), folder: els.doc.querySelector('[data-folder-in]').value.trim(), pin: !!e.item.pin },
      body: { fields: e.fields.filter(f => f.value !== '').map(({ k, label, value }) => ({ k, label: label.trim(), value })), note: e.note?.value() ?? e.noteText },
    }
  }

  function endEdit() {
    state.edit?.note?.destroy()
    state.edit = null
  }

  async function saveEdit() {
    const e = state.edit
    if (!e || state.saving) return
    const { meta: m, body } = readEdit()
    state.saving = true
    renderNotice()
    try {
      state.current = await keychain.put(e.id, m, body)
      state.body = body
      state.shown = `${state.current}/${meta(state.current)?.rev}`
      endEdit()
      toast(t('saved'))
      renderEntry()
    } catch (err) { fail(err) }
    state.saving = false
    render()
  }

  async function leaveEdit() {
    if (!state.edit) return true
    if (state.edit.dirty && !await confirm({ title: t('discardTitle'), yes: t('discard'), no: t('keep'), danger: true })) return false
    endEdit()
    return true
  }

  // ---------- menu and dialogs ----------
  function openMenu() {
    const items = state.tab === 'vault' ? parts.menu() : [
      ['devices', 'devices', 'devices'], ['change', 'changePhrase', 'key'],
      ...(host.saveFile ? [['export', 'exportCopy', 'download']] : []),
      ['import', 'importCopy', 'upload'], ['signout', 'signOut', 'logout'],
    ]
    els.menu.innerHTML = items.map(([act, text, ic]) => `<button role="menuitem" data-act="${act}">${icon(ic)}<span>${esc(t(text))}</span></button>`).join('')
    els.menu.hidden = els.scrim.hidden = false
    const from = $('[data-act="menu"]').getBoundingClientRect()
    const box = root.getBoundingClientRect()
    els.menu.style.top = `${from.bottom - box.top + 4}px`
    els.menu.style.left = `${Math.max(8, Math.min(from.right - box.left - els.menu.offsetWidth, box.width - els.menu.offsetWidth - 8))}px`
  }
  const closeMenu = () => { els.menu.hidden = els.scrim.hidden = true }

  // Resolves with the value of the button pressed, or null when dismissed.
  function dialog(html, wire = () => {}) {
    els.dialog.innerHTML = html
    els.dialog.returnValue = ''
    els.dialog.showModal()
    wire(els.dialog)
    return new Promise(done => els.dialog.addEventListener('close', () => { const v = els.dialog.returnValue; els.dialog.innerHTML = ''; done(v || null) }, { once: true }))
  }
  const confirm = ({ title, text = '', yes, no = t('cancel'), danger = false }) => dialog(`
    <form method="dialog" class="nt-dialog__form">
      <h3 class="nt-dialog__title">${esc(title)}</h3>
      ${text ? `<p class="nt-dialog__msg">${esc(text)}</p>` : ''}
      <div class="nt-dialog__actions"><button class="nt-btn" value="">${esc(no)}</button><button class="nt-btn nt-btn--${danger ? 'danger' : 'primary'}" value="yes">${esc(yes)}</button></div>
    </form>`)

  async function generateFor(row) {
    let made = ''
    const chosen = await dialog(`
      <form method="dialog" class="nt-dialog__form">
        <h3 class="nt-dialog__title">${icon('dice')}${esc(t('generator'))}</h3>
        <output class="ky-made"></output>
        <label class="ky-range"><span>${esc(t('length'))} <b data-n>20</b></span><input type="range" name="size" min="8" max="64" value="20" /></label>
        <label class="ky-check"><input type="checkbox" class="nt-task" name="digits" checked />${esc(t('digits'))}</label>
        <label class="ky-check"><input type="checkbox" class="nt-task" name="symbols" checked />${esc(t('symbols'))}</label>
        <div class="nt-dialog__actions"><button class="nt-btn" type="button" data-again>${esc(t('generate'))}</button><button class="nt-btn nt-btn--primary" value="yes">${esc(t('use'))}</button></div>
      </form>`, box => {
      const form = box.querySelector('form')
      const draw = () => {
        const { size, digits, symbols } = form.elements
        made = newPassword({ length: +size.value, digits: digits.checked, symbols: symbols.checked })
        box.querySelector('[data-n]').textContent = size.value
        box.querySelector('.ky-made').textContent = made
      }
      form.addEventListener('input', draw)
      box.querySelector('[data-again]').addEventListener('click', draw)
      draw()
    })
    if (!chosen || !state.edit) return
    state.edit.fields[row].value = made
    state.edit.dirty = true
    els.doc.querySelector(`[data-row="${row}"] [data-f="value"]`).value = made
  }

  async function showDevices() {
    const inVault = state.tab === 'vault'
    let list = []
    try { list = await keychain.devices() } catch (err) { fail(err); return }
    const id = await dialog(`
      <form method="dialog" class="nt-dialog__form">
        <h3 class="nt-dialog__title">${icon('devices')}${esc(t('devices'))}</h3>
        <p class="nt-dialog__msg ky-small">${esc(t(inVault ? 'vDevicesDesc' : 'devicesDesc'))}</p>
        <ul class="ky-devices">${list.map(d => `
          <li>${icon(d.paper ? 'paper' : 'finger')}<span><b>${esc(d.paper ? t(inVault ? 'vPapers' : 'paperKit') : d.name)}</b><small>${d.own ? `${esc(t('thisDevice'))} · ` : ''}${esc(t('since', { date: day(d.added) }))}</small></span>
          ${d.own || d.paper || d.fixed || keychain.readOnly ? '' : `<button class="nt-btn ky-sm" value="${esc(d.id)}">${esc(t('retire'))}</button>`}</li>`).join('')}</ul>
        <div class="nt-dialog__actions"><button class="nt-btn nt-btn--primary" value="">${esc(t('done'))}</button></div>
      </form>`)
    if (!id) return
    const target = list.find(d => d.id === id)
    if (!await confirm({ title: t('retireTitle', { title: target.name }), text: t(inVault ? 'vRetireDesc' : 'retireDesc'), yes: t('retire'), danger: true })) return
    try { await keychain.retire(id) } catch (err) { fail(err) }
    showDevices()
  }

  async function changePhrase() {
    if (keychain.readOnly) { toast(tError('offline')); return }
    let paper = false
    const go = await dialog(`
      <form method="dialog" class="nt-dialog__form">
        <h3 class="nt-dialog__title">${icon('key')}${esc(t('changeTitle'))}</h3>
        <p class="nt-dialog__msg">${esc(t('changeDesc'))}</p>
        <label class="ky-check"><input type="checkbox" class="nt-task" name="paper" /><span>${esc(t('alsoPaper'))}<small>${esc(t('alsoPaperDesc'))}</small></span></label>
        <div class="nt-dialog__actions"><button class="nt-btn" value="">${esc(t('cancel'))}</button><button class="nt-btn nt-btn--primary" value="yes">${esc(t('next'))}</button></div>
      </form>`, box => box.querySelector('[name="paper"]').addEventListener('change', e => { paper = e.target.checked }))
    if (go) startWizard('change', paper)
  }

  function pickBackup() {
    if (keychain.readOnly) { toast(tError('offline')); return }
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const text = await input.files[0]?.text()
      if (!text) return
      const got = {}
      const inVault = state.tab === 'vault'
      const go = await dialog(`
        <form method="dialog" class="nt-dialog__form">
          <h3 class="nt-dialog__title">${icon('upload')}${esc(t('importCopy'))}</h3>
          <p class="nt-dialog__msg">${esc(t(inVault ? 'vImportDesc' : 'importDesc'))}</p>
          ${inVault ? field('a', t('halfA'), { area: true }) + field('b', t('halfB'), { area: true }) : field('phrase', t('phrase'), { area: true }) + field('code', t('code'), { area: true })}
          <div class="nt-dialog__actions"><button class="nt-btn" value="">${esc(t('cancel'))}</button><button class="nt-btn nt-btn--primary" value="yes">${esc(t('restore'))}</button></div>
        </form>`, box => box.addEventListener('input', e => { got[e.target.name] = e.target.value }))
      if (!go) return
      try { toast(t('restored', { n: await keychain.restore(text, { phrase: '', code: '', a: '', b: '', ...got }) })) } catch (err) { fail(err) }
      render()
    }
    input.click()
  }

  // ---------- closing ----------
  // What was being written is saved first: closing by itself must not lose it.
  let closing = false
  async function lock({ save = true } = {}) {
    if (closing || keychain.status !== 'open') return
    closing = true
    const pending = save && state.edit?.dirty ? readEdit() : null
    const id = state.edit?.id ?? null
    endEdit()
    state.wizard = null
    wipeScreen()
    if (pending) {
      try { await keychain.put(id, pending.meta, pending.body); toast(t('unsaved')) } catch (err) { console.warn(err) }
    }
    keychain.lock()
    closing = false
    state.vPaper = false
    if (state.tab === 'quick') state.greet = 'later'
    render()
  }

  function wipeScreen() {
    Object.assign(state, { current: null, body: null, query: '' })
    clearTimeout(now.reveal)
    closeMenu()
    if (els.dialog.open) els.dialog.close()
    els.search.value = ''
    for (const el of [els.list, els.doc, els.crumbs, els.actions, els.print]) el.innerHTML = ''
    root.dataset.view = 'list'
    els.gate.hidden = false
    els.shell.hidden = true
  }

  const awake = () => {
    state.last = Date.now()
    if (state.greet === 'now' || state.slept) { state.slept = false; returned() }
  }
  let away = 0
  let leaving = 0
  const idle = async () => {
    if (keychain.status !== 'open') return
    const unused = Date.now() - state.last > (state.wizard ? WRITING : IDLE[state.tab])
    const gone = state.tab === 'vault' && !state.wizard && away && Date.now() - away > AWAY
    if (!unused && !gone) return
    await lock()
    state.slept = true
  }
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(ev, awake, { passive: true })
  const clock = setInterval(idle, 5000)
  const onReturn = async () => {
    clearTimeout(leaving)
    if (document.hidden) { away ||= Date.now(); leaving = setTimeout(idle, AWAY + 500) }
    if (!document.hidden) { await idle(); away = 0; returned(); parts.look() }
    // Leaving after a refusal counts as a new arrival; the prompt itself does not.
    else if (!state.greet && !state.asking && state.screen === 'locked') state.greet = 'later'
  }
  document.addEventListener('visibilitychange', onReturn)
  window.addEventListener('focus', onReturn)

  // Leaves the space on screen closed, also halfway through opening it.
  async function leaveSpace() {
    await lock()
    state.wizard = null
    state.error = ''
    state.vPaper = false
    busy(false)
    if (state.tab === 'vault') vault.leave()
  }
  async function showTab(tab) {
    if (tab === state.tab || !await leaveEdit()) return
    await leaveSpace()
    state.tab = tab
    keychain = tab === 'vault' ? vault : quick
    state.greet = tab === 'quick' ? 'now' : null
    state.screen = null
    renderTabs()
    render()
    if (tab === 'vault') await vault.start()
  }

  // ---------- events ----------
  const ACTS = {
    tab: b => showTab(b.dataset.tab),
    home: async () => { if (await leaveEdit()) { await leaveSpace(); host.home() } },
    signin: () => step(() => host.signIn()),
    signout: async () => { closeMenu(); await leaveSpace(); await host.signOut() },
    wizard: () => startWizard('create'),
    another: () => { state.wizard.phrase = newPhrase(state.wizard.words); renderGate(true) },
    'wizard-next': wizardNext,
    'wizard-back': () => { state.wizard.at--; state.error = ''; renderGate(true) },
    'wizard-cancel': async () => { const w = state.wizard; state.wizard = null; state.error = ''; await w.cancelled?.(); render() },
    print: printPaper,
    enroll: () => step(() => keychain.enroll({ phrase: formValue('phrase'), code: formValue('code'), name: host.name })),
    unlock: () => { state.greet = null; return unlock() },
    'unlock-phrase': () => { const phrase = formValue('phrase'); return step(() => keychain.unlockWithPhrase(phrase), 'wrongPhrase') },
    again: async () => {
      if (!await confirm({ title: t('again'), text: t('againDesc'), yes: t('againYes'), danger: true })) return
      state.error = ''
      await keychain.forgetDevice()
      renderGate(true)
    },
    new: async () => { if (await leaveEdit()) startEdit(null) },
    lock: async () => { if (await leaveEdit()) lock() },
    menu: openMenu,
    'close-menu': closeMenu,
    clear: () => { state.query = els.search.value = ''; renderList(); els.search.focus() },
    back,
    edit: () => startEdit(state.current),
    'cancel-edit': async () => { if (await leaveEdit()) { root.dataset.view = state.current ? 'note' : 'list'; renderList(); renderEntry() } },
    save: saveEdit,
    pin: () => { const i = meta(state.current); return keychain.setMeta(i.id, { pin: !i.pin }).then(renderEntry, fail) },
    remove: async () => {
      const i = meta(state.current)
      if (!await confirm({ title: t('removeTitle', { title: i.title }), text: t('removeDesc'), yes: t('remove'), danger: true })) return
      try { await keychain.remove(i.id); state.current = state.body = null; root.dataset.view = 'list'; renderEntry() } catch (err) { fail(err) }
      render()
    },
    reveal: b => reveal(+b.dataset.i),
    copy: b => copyField(+b.dataset.i),
    add: b => { state.edit.fields.push({ k: b.dataset.k, label: '', value: '' }); renderRows(); els.doc.querySelector('[data-row]:last-child [data-f="value"]').focus() },
    drop: b => { state.edit.fields.splice(+b.closest('[data-row]').dataset.row, 1); state.edit.dirty = true; renderRows() },
    generate: b => generateFor(+b.closest('[data-row]').dataset.row),
    peek: b => {
      const input = b.parentElement.querySelector('[data-f="value"]')
      const shown = input.classList.toggle('is-shown')
      if (host.maskWithType) input.type = shown ? 'text' : 'password'
      b.innerHTML = icon(shown ? 'eyeOff' : 'eye')
    },
    devices: () => { closeMenu(); showDevices() },
    change: async () => { closeMenu(); if (await leaveEdit()) changePhrase() },
    export: async () => {
      closeMenu()
      if (await host.saveFile(`keys-${state.tab === 'vault' ? 'boveda-' : ''}${new Date().toISOString().slice(0, 10)}.json`, await keychain.backup()) !== false) toast(t('exported'))
    },
    import: () => { closeMenu(); pickBackup() },
  }
  const parts = vaultParts({ vault, host, state, ui: { button, field, step, formValue: name => formValue(name), renderGate, render, toast, dialog, confirm, els } })
  for (const [name, run] of Object.entries(parts.ACTS)) ACTS[name] = async b => { closeMenu(); if (!state.edit || await leaveEdit()) return run(b) }
  root.addEventListener('click', e => {
    const row = e.target.closest('[data-id]')
    if (row && els.list.contains(row)) { openEntry(row.dataset.id); return }
    const b = e.target.closest('[data-act]')
    if (!b || b.disabled || (b.type === 'submit' && els.card.contains(b))) return
    if (state.busy && els.card.contains(b)) return
    ACTS[b.dataset.act]?.(b)
  })
  els.card.addEventListener('submit', e => { e.preventDefault(); if (!state.busy) ACTS[els.card.querySelector('[type="submit"]')?.dataset.act]?.() })
  els.card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'TEXTAREA') { e.preventDefault(); els.card.requestSubmit() } })
  els.search.addEventListener('input', () => { state.query = els.search.value; renderList() })
  els.doc.addEventListener('input', e => {
    if (!state.edit) return
    state.edit.dirty = true
    const row = e.target.closest('[data-row]')
    if (row && e.target.dataset.f) state.edit.fields[+row.dataset.row][e.target.dataset.f] = e.target.value
  })
  root.addEventListener('keydown', e => { if (state.edit && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveEdit() } })

  // True when there was something to go back from (Android back button).
  function back() {
    if (els.dialog.open) { els.dialog.close(); return true }
    if (!els.menu.hidden) { closeMenu(); return true }
    if (state.wizard) { if (state.wizard.at) ACTS['wizard-back'](); else ACTS['wizard-cancel'](); return true }
    if (state.tab === 'vault' && keychain.status !== 'open') { showTab('quick'); return true }
    if (keychain.status === 'open' && root.dataset.view === 'note') {
      if (state.edit && state.current) { ACTS['cancel-edit'](); return true }
      leaveEdit().then(ok => { if (!ok) return; state.current = state.body = null; root.dataset.view = 'list'; render(); renderEntry() })
      return true
    }
    return false
  }

  function render() {
    if (closing) return
    if (keychain.notice) { state.error = t(keychain.notice); keychain.notice = null; endEdit(); wipeScreen(); state.screen = null }
    const was = state.screen
    renderGate()
    if (state.screen !== 'open') { greet(); return }
    if (state.tab === 'quick') state.greet = null
    if (was !== 'open') { state.error = ''; awake(); renderEntry() }
    renderNotice()
    renderList()
    if (state.current && !state.edit) followEntry()
  }

  // Another device changed or deleted the entry being read.
  async function followEntry() {
    const item = meta(state.current)
    if (!item) { state.current = state.body = null; root.dataset.view = 'list'; renderEntry(); return }
    if (state.shown === `${item.id}/${item.rev}`) return
    state.shown = `${item.id}/${item.rev}`
    try { state.body = await keychain.read(item.id); renderEntry() } catch {}
  }

  quick.onChange = () => { if (state.tab === 'quick') render() }
  vault.onChange = () => { if (state.tab === 'vault') render() }
  const onLang = () => { labels(); renderGate(true); if (state.screen === 'open' && !state.edit) { renderNotice(); renderList(); renderEntry() } }
  window.addEventListener('langchanged', onLang)
  labels()
  renderGate()
  Promise.resolve(host.supported()).then(ok => { state.supported = ok; render() })

  return {
    // undefined: unknown yet · null: signed out · false: not allowed
    setUser(user) {
      state.user = user
      render()
      if (state.tab === 'vault' && vault.status !== 'open') vault.start()
      parts.look()
    },
    refresh: render,
    async lock() { await lock(); state.slept = true },
    async lockVault() { if (state.tab === 'vault') await lock() },
    back,
    dispose() { clearInterval(clock); document.removeEventListener('visibilitychange', onReturn); window.removeEventListener('focus', onReturn); parts.dispose(); vault.lock(); quick.dispose() },
  }
}
