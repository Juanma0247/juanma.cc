import { currentLang } from '../notes/i18n.js'

const STR = {
  en: { signIn: 'Sign in with Google', signOut: 'Sign out', unauthorized: 'This account cannot open Space' },
  es: { signIn: 'Iniciar sesión con Google', signOut: 'Cerrar sesión', unauthorized: 'Esta cuenta no puede abrir Space' },
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// Account block of the Space menu (web /space/apps and the apps' launcher):
// the only place in Space where the session is opened or closed. `watch`
// subscribes to the signed-in user and returns an unsubscribe function.
export function mountAccount(el, { watch, signIn, signOut, isAllowed = () => true }) {
  el.classList.add('sp-account')
  let user = null
  let busy = false

  function render() {
    const s = STR[currentLang()] ?? STR.en
    if (!user) {
      el.innerHTML = `<button type="button" class="sp-account__btn" data-account="signin">${esc(s.signIn)}</button>`
      return
    }
    const name = user.displayName || user.email || ''
    const photo = user.photoURL ? `<img class="sp-account__avatar" src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="sp-account__avatar">${esc(name[0] ?? '?')}</span>`
    el.innerHTML = `
      ${photo}
      <span class="sp-account__text"><b>${esc(name)}</b><small>${esc(isAllowed(user) ? user.email : s.unauthorized)}</small></span>
      <button type="button" class="sp-account__btn" data-account="signout">${esc(s.signOut)}</button>`
  }

  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-account]')
    if (!b || busy) return
    busy = true
    try { await (b.dataset.account === 'signin' ? signIn() : signOut()) } catch (err) { console.warn(err) }
    busy = false
  })

  const stop = watch(u => { user = u; render() })
  const onLang = () => render()
  window.addEventListener('langchanged', onLang)
  render()
  return () => { stop?.(); window.removeEventListener('langchanged', onLang) }
}
