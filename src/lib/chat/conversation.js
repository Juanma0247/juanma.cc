import { MAX, readLocal, writeLocal } from './config.js'
import { autosize } from './composer.js'
import { icon } from './icons.js'
import { markdown } from './markdown.js'
import { clock, day, esc } from './views.js'
import { t } from './i18n.js'

// Messages and message box, the same for the visitor (`me: 'visitor'`) and for
// the owner (`me: 'owner'`).
export function createConversation({ me, draftKey, onSend, onError }) {
  const log = document.createElement('div')
  log.className = 'ch-log'
  log.setAttribute('role', 'log')
  const form = document.createElement('form')
  form.className = 'ch-send'
  form.innerHTML = `<textarea rows="1" maxlength="${MAX.message}"></textarea><button type="submit" class="ch-btn is-main ch-send__btn" disabled>${icon('send')}</button>`
  const area = form.querySelector('textarea')
  const button = form.querySelector('button')
  let busy = false
  let key = draftKey

  function label() {
    area.placeholder = t('message')
    area.setAttribute('aria-label', t('message'))
    button.title = t('send')
    button.setAttribute('aria-label', t('send'))
  }
  const refresh = () => { autosize(area); button.disabled = busy || !area.value.trim() }

  area.addEventListener('input', () => { writeLocal(key, area.value || null); refresh() })
  area.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return
    const touch = matchMedia('(pointer: coarse)').matches
    if (e.ctrlKey || e.metaKey || (!touch && !e.shiftKey)) { e.preventDefault(); form.requestSubmit() }
  })
  form.addEventListener('submit', async e => {
    e.preventDefault()
    const text = area.value.trim()
    if (busy || !text) return
    const sentKey = key
    busy = true
    refresh()
    try {
      await onSend(text)
      writeLocal(sentKey, null)
      if (key === sentKey) area.value = ''
    } catch (err) {
      console.warn(err)
      onError(err)
    }
    busy = false
    refresh()
    area.focus()
  })
  label()

  return {
    log,
    form,
    label,
    focus: () => area.focus(),
    draft(k) {
      key = k
      area.value = readLocal(k, '')
      requestAnimationFrame(refresh)
    },
    render(messages) {
      const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 80
      let last = ''
      log.innerHTML = messages.map(m => {
        const d = new Date(m.at).toDateString()
        const sep = d === last ? '' : `<p class="ch-day"><span>${esc(day(m.at))}</span></p>`
        last = d
        return `${sep}<div class="ch-msg${m.from === me ? ' is-mine' : ''}"><div class="md">${markdown(m.text)}</div><time>${esc(clock(m.at))}</time></div>`
      }).join('')
      if (atEnd || messages.at(-1)?.from === me) log.scrollTop = log.scrollHeight
    },
    toEnd() { log.scrollTop = log.scrollHeight },
  }
}
