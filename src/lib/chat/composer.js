import { LS, MAX, readLocal, writeLocal } from './config.js'
import { icon, GOOGLE } from './icons.js'
import { esc } from './views.js'
import { t } from './i18n.js'

const TOOLS = ['bold', 'italic', 'quote', 'list', 'link', 'code']
const WRAP = { bold: '**', italic: '*', code: '`' }
const LINE = { quote: '> ', list: '- ' }

export function readIdentity() {
  const saved = readLocal(LS.identity, {})
  return { mode: ['anon', 'name', 'google'].includes(saved.mode) ? saved.mode : 'anon', name: saved.name ?? '', account: saved.account ?? '' }
}
export const saveIdentity = identity => writeLocal(LS.identity, identity)

function replace(area, start, end, text, from, to) {
  area.focus()
  area.setSelectionRange(start, end)
  // execCommand keeps the browser's undo history; setRangeText is the fallback.
  if (!document.execCommand('insertText', false, text)) area.setRangeText(text, start, end, 'end')
  area.setSelectionRange(from, to)
  area.dispatchEvent(new Event('input', { bubbles: true }))
}

function format(area, tool) {
  const { selectionStart: s, selectionEnd: e, value } = area
  const sel = value.slice(s, e)
  if (WRAP[tool]) {
    const w = WRAP[tool]
    replace(area, s, e, w + sel + w, s + w.length, e + w.length)
  } else if (tool === 'link') {
    const url = 'https://'
    const label = sel || t('link').toLowerCase()
    const at = s + label.length + 3
    replace(area, s, e, `[${label}](${url})`, at, at + url.length)
  } else {
    const start = value.lastIndexOf('\n', s - 1) + 1
    const text = value.slice(start, e).split('\n').map(l => LINE[tool] + l).join('\n')
    replace(area, start, e, text, start + text.length, start + text.length)
  }
}

export function autosize(area) {
  area.style.height = 'auto'
  area.style.height = `${Math.min(area.scrollHeight + 2, window.innerHeight * 0.5)}px`
}

// How the visitor signs. `onGoogle` opens the sign-in and resolves to the
// account's name, or null when it was cancelled.
export function identityPicker({ onGoogle, onSignOut, onChange = () => {} }) {
  const el = document.createElement('div')
  el.className = 'ch-identity'
  let identity = readIdentity()
  let busy = false

  function render() {
    const opt = (mode, svg, label) => `<button type="button" class="ch-opt${identity.mode === mode ? ' is-on' : ''}" data-mode="${mode}" aria-pressed="${identity.mode === mode}">${svg}<span>${esc(t(label))}</span></button>`
    el.innerHTML = `
      <div class="ch-opts" role="group" aria-label="${esc(t('identity'))}">
        ${opt('anon', icon('mask'), 'anon')}${opt('name', icon('user'), 'byName')}${opt('google', GOOGLE, 'google')}
      </div>
      ${identity.mode === 'name' ? `<input class="ch-input" type="text" name="name" maxlength="${MAX.name}" autocomplete="name" placeholder="${esc(t('yourName'))}" aria-label="${esc(t('yourName'))}" value="${esc(identity.name)}">` : ''}
      ${identity.mode === 'google' ? `<p class="ch-signed">${esc(t('googleAs', { name: identity.account }))} <button type="button" class="ch-link" data-signout>${esc(t('signOut'))}</button></p>` : ''}`
  }

  function set(next) {
    identity = { ...identity, ...next }
    saveIdentity(identity)
    render()
    onChange(identity)
  }

  el.addEventListener('click', async e => {
    if (busy) return
    if (e.target.closest('[data-signout]')) { await onSignOut(); set({ mode: 'anon', account: '' }); return }
    const mode = e.target.closest('[data-mode]')?.dataset.mode
    if (!mode || mode === identity.mode) return
    if (mode === 'google') {
      busy = true
      const account = await onGoogle().finally(() => { busy = false })
      if (account) set({ mode, account })
      return
    }
    set({ mode })
    el.querySelector('input')?.focus()
  })
  el.addEventListener('input', e => {
    if (e.target.name !== 'name') return
    identity.name = e.target.value
    saveIdentity(identity)
    onChange(identity)
  })
  render()
  return { el, get value() { return identity }, set, refresh: () => { identity = readIdentity(); render() } }
}

// Markdown composer of a comment or a reply.
//   onSubmit({ text, isPrivate, identity }) resolves when it was sent.
export function createComposer({ owner = false, reply = false, onSubmit, onCancel, onGoogle, onSignOut }) {
  const el = document.createElement('form')
  el.className = `ch-composer${reply ? ' is-reply' : ''}`
  el.noValidate = true
  let isPrivate = false
  let busy = false

  el.innerHTML = `
    <div data-identity>${owner ? `<p class="ch-signed">${esc(t('asOwner'))}</p>` : ''}</div>
    <div class="ch-box">
      <textarea rows="${reply ? 2 : 4}" maxlength="${MAX.comment}"></textarea>
      <div class="ch-preview md" hidden></div>
      <div class="ch-box__bar">
        <div class="ch-tools" title="${esc(t('markdown'))}">${TOOLS.map(k => `<button type="button" class="ch-tool" data-tool="${k}" title="${esc(t(k))}" aria-label="${esc(t(k))}">${icon(k)}</button>`).join('')}</div>
        <button type="button" class="ch-link" data-preview aria-pressed="false">${esc(t('preview'))}</button>
      </div>
    </div>
    <div class="ch-foot">
      ${owner || reply ? '' : `
      <div class="ch-opts" role="group" aria-label="${esc(t('visibility'))}">
        <button type="button" class="ch-opt is-on" data-private="0" aria-pressed="true">${icon('globe')}<span>${esc(t('public'))}</span></button>
        <button type="button" class="ch-opt" data-private="1" aria-pressed="false">${icon('lock')}<span>${esc(t('private'))}</span></button>
      </div>`}
      <p class="ch-hint" data-hint></p>
      <div class="ch-actions">
        ${onCancel ? `<button type="button" class="ch-btn" data-cancel>${esc(t('cancel'))}</button>` : ''}
        <button type="submit" class="ch-btn is-main" data-submit></button>
      </div>
    </div>
    <p class="ch-error" role="alert" hidden></p>`

  const area = el.querySelector('textarea')
  const preview = el.querySelector('.ch-preview')
  const submit = el.querySelector('[data-submit]')
  const hint = el.querySelector('[data-hint]')
  const error = el.querySelector('.ch-error')
  const picker = owner ? null : identityPicker({ onGoogle, onSignOut, onChange: refresh })
  if (picker) el.querySelector('[data-identity]').append(picker.el)
  if (!reply) area.value = readLocal(LS.draft, '')

  function refresh() {
    const google = picker?.value.mode === 'google'
    area.placeholder = t(isPrivate ? 'privatePlaceholder' : reply ? 'replyPlaceholder' : owner ? 'ownerPlaceholder' : 'placeholder')
    area.setAttribute('aria-label', area.placeholder)
    submit.textContent = t(busy ? 'sending' : isPrivate ? 'sendPrivate' : reply ? 'publishReply' : 'publish')
    submit.disabled = busy || !area.value.trim()
    hint.textContent = owner ? '' : `${t(isPrivate ? (google ? 'hintPrivateGoogle' : 'hintPrivate') : google ? 'hintGoogle' : 'hintReview')} ${t('privacy')}`
    el.querySelectorAll('[data-private]').forEach(b => {
      const on = (b.dataset.private === '1') === isPrivate
      b.classList.toggle('is-on', on)
      b.setAttribute('aria-pressed', String(on))
    })
  }

  function fail(key) {
    error.textContent = key ? t(key) : ''
    error.hidden = !key
  }

  async function togglePreview(on) {
    const btn = el.querySelector('[data-preview]')
    btn.setAttribute('aria-pressed', String(on))
    btn.textContent = t(on ? 'write' : 'preview')
    el.querySelector('.ch-tools').style.visibility = on ? 'hidden' : ''
    if (on) {
      const { markdown } = await import('./markdown.js')
      preview.innerHTML = area.value.trim() ? markdown(area.value) : `<p class="ch-muted">${esc(t('previewEmpty'))}</p>`
    }
    preview.hidden = !on
    area.hidden = on
    if (!on) area.focus()
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.tool) format(area, b.dataset.tool)
    else if (b.hasAttribute('data-preview')) togglePreview(preview.hidden)
    else if (b.dataset.private) { isPrivate = b.dataset.private === '1'; refresh() }
    else if (b.hasAttribute('data-cancel')) onCancel()
  })
  area.addEventListener('input', () => {
    autosize(area)
    if (!reply) writeLocal(LS.draft, area.value || null)
    fail(null)
    refresh()
  })
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); el.requestSubmit() }
    if (e.key === 'Escape' && onCancel) { e.stopPropagation(); onCancel() }
  })
  el.addEventListener('submit', async e => {
    e.preventDefault()
    const text = area.value.trim()
    if (busy || !text) return
    if (picker?.value.mode === 'name' && !picker.value.name.trim()) {
      fail('needName')
      picker.el.querySelector('input')?.focus()
      return
    }
    busy = true
    fail(null)
    refresh()
    try {
      await onSubmit({ text, isPrivate, identity: picker?.value ?? null })
      area.value = ''
      if (!reply) writeLocal(LS.draft, null)
      if (!preview.hidden) await togglePreview(false)
      area.blur()
      autosize(area)
    } catch (err) {
      console.warn(err)
      fail('sendError')
    }
    busy = false
    refresh()
  })
  refresh()
  requestAnimationFrame(() => { if (area.value) autosize(area) })
  return {
    el,
    picker,
    focus: () => area.focus(),
    insert(text) {
      if (area.value.trim()) text = `${area.value.replace(/\s+$/, '')}\n\n${text}`
      area.value = text
      area.dispatchEvent(new Event('input', { bubbles: true }))
      area.focus()
      area.setSelectionRange(text.length, text.length)
    },
  }
}
