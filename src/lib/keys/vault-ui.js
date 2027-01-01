import { newPhrase } from './crypto.js'
import { newHalves } from './kit.js'
import { t, tError, currentLang } from './i18n.js'
import { icon } from './icons.js'

const WORDS = 7
const ASK_EVERY = 5000
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// What the Vault adds to the interface of Keys: the screens before it opens,
// its menu and the approval on the phone. Everything after opening is the same
// as in the Llavero (ui.js), which passes its own pieces in `ui`.
export function vaultParts({ vault, host, state, ui }) {
  const { button, field, step, formValue, renderGate, render, toast, dialog, els } = ui
  const onPhone = !!vault.phone
  const link = (act, text) => `<button type="button" class="nt-btn" data-act="${act}"><span>${esc(t(text))}</span></button>`
  const halfFields = () => field('a', t('halfA'), { area: true }) + field('b', t('halfB'), { area: true })
  const halvesTyped = () => ({ a: formValue('a'), b: formValue('b') })
  const p = text => `<p>${esc(t(text))}</p>`

  const SCREENS = {
    'v-load': () => ({ ic: 'vault', title: t('vault'), body: `<p class="nt-gate__loading">${esc(t('loading'))}</p>` }),
    'v-offline': () => ({ ic: 'vault', title: t('waitTitle'), body: p('vOffline'), actions: button('v-start', 'vRetry', { primary: true }) }),
    'v-none': () => ({ ic: 'vault', title: t('vault'), body: p('vNone'), actions: button('v-start', 'vRetry') }),
    'v-new': () => ({ ic: 'vault', title: t('vNewTitle'), body: `${p('vNewDesc')}<p class="ky-warn">${esc(t('vNewWarn'))}</p>`, actions: button('v-create', 'start', { primary: true }) }),
    'v-recover': () => ({
      ic: 'paper', title: t(vault.status === 'phrase' ? 'vPaperTitle' : 'vRecoverTitle'), body: p('vRecoverDesc') + halfFields(),
      actions: button('v-recover', 'next', { primary: true }), foot: vault.status === 'phrase' ? link('v-paper', 'vWithPhrase') : '',
    }),
    'v-phrase': () => ({
      ic: 'vault', title: t('vOpenTitle'),
      body: `${p(onPhone ? 'vOpenPhone' : 'vOpenOwn')}${field('phrase', t('phrase'), { area: true })}${remote()}`,
      actions: button('v-open', 'open', { ic: icon('finger'), primary: true }), foot: link('v-paper', onPhone ? 'vForgot' : 'vNoPhone'),
    }),
    'v-paper-own': () => ({ ic: 'paper', title: t('vPaperTitle'), body: p('vPaperDesc') + halfFields(), actions: button('v-open', 'open', { ic: icon('finger'), primary: true }), foot: link('v-paper', 'vWithPhone') }),
    'v-mail': () => ({ ic: 'mail', title: t('vMailTitle'), body: `${p('vMailDesc')}${field('email', t('vMail'))}`, actions: button('v-send', 'vSend', { primary: true }) }),
    'v-code': () => ({
      ic: 'mail', title: t('vCodeTitle'),
      body: `${p('vCodeDesc')}${field('code', t('vCode'))}${state.vPaper ? halfFields() : field('phrase', t('phrase'), { area: true })}`,
      actions: button('v-cancel', 'back') + button('v-open', state.vPaper ? 'open' : 'next', { primary: true }), foot: link('v-paper', state.vPaper ? 'vWithPhone' : 'vNoPhone'),
    }),
    'v-wait': () => ({ ic: 'devices', title: t('vWaitTitle'), body: p('vWaitDesc'), actions: button('v-cancel', 'cancel') }),
    'v-number': () => ({
      ic: 'devices', title: t('vNumberTitle'), body: `<output class="ky-number">${esc(`${vault.number.slice(0, 3)} ${vault.number.slice(3)}`)}</output>${p('vNumberDesc')}`,
      actions: button('v-cancel', 'cancel'),
    }),
    'v-again': () => ({ ic: 'vault', title: t('dueTitle'), body: p('vAgain') + field('phrase', t('phrase'), { area: true }), actions: button('v-cancel', 'cancel') + button('v-retry', 'open', { primary: true }) }),
  }

  function screen() {
    const s = vault.status
    if (s === 'open') return s
    if (s === 'account') return 'signin'
    if (s === 'phrase' && state.vPaper) return onPhone ? 'v-recover' : 'v-paper-own'
    return `v-${s}`
  }

  // ---------- phone: what is open elsewhere, and the requests ----------
  let elsewhere = null
  const remote = () => (elsewhere ? `<div class="ky-remote">${icon('devices')}<span><b>${esc(elsewhere.name)}</b><small>${esc(t('vElsewhere', { n: elsewhere.n }))}</small></span><button type="button" class="nt-btn ky-sm" data-act="v-kick">${esc(t('vKick'))}</button></div>` : '')
  let asking = false
  let first = host.arrival === 'approve'

  async function look() {
    if (!onPhone || asking || document.hidden || !state.user) return
    try {
      const { ask, open } = await vault.pending()
      const text = open && `${open.id}/${open.n}`
      const before = elsewhere && `${elsewhere.id}/${elsewhere.n}`
      elsewhere = open
      // Never while something is being typed.
      if (text !== before && state.screen === 'v-phrase' && !formValue('phrase')) renderGate(true)
      if (ask && !asking && !els.dialog.open) await approve(ask)
      else if (first && !ask) toast(t('vGone'))
      first = false
    } catch (err) { if (err.code !== 'offline') console.warn(err) }
  }
  const watch = onPhone ? setInterval(look, ASK_EVERY) : 0

  async function approve(ask) {
    asking = true
    let grant = null
    let settled = false
    const box = els.dialog
    const refuse = () => { settled = true; vault.stopApproving(); vault.refuse(ask.id).catch(() => {}) }
    const closed = dialog(`
      <form class="nt-dialog__form">
        <h3 class="nt-dialog__title">${icon('vault')}${esc(t('vAskTitle'))}</h3>
        <p class="nt-dialog__msg"><b>${esc(ask.name)}</b><br>${esc(t(ask.kind === 'own' ? 'vAskOwn' : 'vAskBorrowed'))}</p>
        <label class="nt-dialog__label"><span>${esc(t('vAskNumber'))}</span><input class="nt-input ky-digits" name="number" inputmode="numeric" maxlength="7" autocomplete="off" disabled /></label>
        <p class="nt-gate__error" role="alert" data-said hidden></p>
        <div class="nt-dialog__actions"><button class="nt-btn nt-btn--danger" type="button" data-no>${esc(t('vRefuse'))}</button><button class="nt-btn nt-btn--primary" disabled>${icon('finger')}<span>${esc(t('vConnecting'))}</span></button></div>
      </form>`, () => {
      const form = box.querySelector('form')
      const go = form.querySelector('.nt-btn--primary')
      box.querySelector('[data-no]').onclick = () => box.close()
      form.onsubmit = async e => {
        e.preventDefault()
        const typed = form.elements.number.value.replace(/\D/g, '')
        if (!grant || typed.length !== 6) return
        go.disabled = true
        settled = true
        try { await grant(typed); toast(t('vApproved')) } catch (err) { toast(tError(err.code ?? 'other')) }
        if (box.contains(form)) box.close()
      }
      vault.approve(ask).then(ready => {
        grant = ready
        go.disabled = form.elements.number.disabled = false
        go.querySelector('span').textContent = t('vApprove')
        form.elements.number.focus()
      }, err => {
        if (settled) return
        settled = true
        toast(tError(err.code ?? 'other'))
        if (box.contains(form)) box.close()
      })
    })
    await closed
    if (!settled) refuse()
    asking = false
  }

  // ---------- creating, recovering and changing ----------
  const papers = halves => ({ codes: [halves.a, halves.b], titles: ['vHalfATitle', 'vHalfBTitle'], alone: 'vHalfAlone', print: 'vHalfPrint' })
  const PAPER_STEPS = ['paper-show/0', 'paper-check/0', 'paper-show/1', 'paper-check/1']
  function wizard(extra) {
    state.wizard = { at: 0, words: WORDS, cancel: true, ...extra }
    state.error = ''
    renderGate(true)
  }
  async function create() {
    const halves = await newHalves()
    wizard({ phrase: newPhrase(WORDS), ...papers(halves), steps: ['phrase-show', 'phrase-check', ...PAPER_STEPS, 'finger'], finish: w => vault.create({ phrase: w.phrase, halves }) })
  }

  async function changePhrase() {
    if (!await ui.confirm({ title: t('changeTitle'), text: t('vChangeDesc'), yes: t('next') })) return
    wizard({ phrase: newPhrase(WORDS), steps: ['phrase-show', 'phrase-check'], finish: w => vault.changePhrase(w.phrase), said: 'changed' })
  }
  async function changePaper() {
    let phrase = ''
    const go = await dialog(`
      <form method="dialog" class="nt-dialog__form">
        <h3 class="nt-dialog__title">${icon('paper')}${esc(t('vChangePaper'))}</h3>
        <p class="nt-dialog__msg">${esc(t('vChangePaperDesc'))}</p>
        ${field('phrase', t('phrase'), { area: true })}
        <div class="nt-dialog__actions"><button class="nt-btn" value="">${esc(t('cancel'))}</button><button class="nt-btn nt-btn--primary" value="yes">${esc(t('next'))}</button></div>
      </form>`, box => box.addEventListener('input', e => { phrase = e.target.value }))
    if (!go) return
    try { await vault.checkPhrase(phrase) } catch (err) { toast(err.code === 'wrong' ? tError('vWrong') : tError(err.code)); return }
    const halves = await newHalves()
    wizard({ ...papers(halves), steps: PAPER_STEPS, finish: () => vault.changePaper(phrase, halves), said: 'vPaperChanged' })
  }

  const ACTS = {
    'v-start': () => vault.start(),
    'v-create': create,
    'v-paper': () => { state.vPaper = !state.vPaper; state.error = ''; renderGate(true) },
    'v-send': () => { const email = formValue('email'); return step(() => vault.sendCode(email, currentLang())) },
    'v-cancel': () => { state.error = ''; return vault.cancel() },
    'v-open': () => {
      const args = state.vPaper ? { halves: halvesTyped() } : { phrase: formValue('phrase') }
      if (vault.status === 'code') args.code = formValue('code')
      return step(() => vault.open(args), 'vWrong')
    },
    'v-retry': () => { const phrase = formValue('phrase'); return step(() => vault.retry(phrase), 'vWrong') },
    'v-recover': () => {
      const halves = halvesTyped()
      return step(async () => {
        await vault.open({ halves })
        state.vPaper = false
        wizard({ phrase: newPhrase(WORDS), steps: ['phrase-show', 'phrase-check', 'finger'], finish: w => vault.takeOver(w.phrase), cancelled: () => vault.cancel() })
      })
    },
    'v-register': async () => {
      if (!await ui.confirm({ title: t('vRegister'), text: t('vRegisterDesc'), yes: t('register') })) return
      try { await vault.register(); toast(t('vRegistered')) } catch (err) { toast(tError(err.code ?? 'other')) }
      render()
    },
    'v-phrase': changePhrase,
    'v-papers': changePaper,
    'v-kick': async () => { const open = elsewhere; elsewhere = null; await vault.refuse(open.id).catch(console.warn); renderGate(true) },
  }

  const menu = () => [
    ...(vault.canRegister ? [['v-register', 'vRegister', 'finger']] : []),
    ...(vault.readOnly ? [] : [
      ['devices', 'devices', 'devices'],
      ...(vault.canChange ? [['v-phrase', 'changePhrase', 'key'], ['v-papers', 'vChangePaper', 'paper']] : []),
      ...(host.saveFile ? [['export', 'exportCopy', 'download']] : []), ['import', 'importCopy', 'upload'],
    ]),
    ...(state.user ? [['signout', 'signOut', 'logout']] : []),
  ]
  const notice = () => (vault.paper ? t('vPaperOpen') : vault.kind === 'borrowed' ? t(vault.registered ? 'vNextTime' : 'vBorrowed') : '')

  return { SCREENS, ACTS, screen, look, menu, notice, dispose: () => clearInterval(watch) }
}
