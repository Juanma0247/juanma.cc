import { currentLang } from '../notes/i18n.js'

const STR = {
  en: { signIn: 'Sign in with Google', signOut: 'Sign out', unauthorized: 'This account cannot open Space', loginTitle: 'Space', loginDesc: 'Personal tools, synced across the web, the phone and the PC.' },
  es: { signIn: 'Iniciar sesión con Google', signOut: 'Cerrar sesión', unauthorized: 'Esta cuenta no puede abrir Space', loginTitle: 'Space', loginDesc: 'Herramientas personales, sincronizadas entre la web, el teléfono y el PC.' },
}
const GOOGLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84Z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"/></svg>'
const LOGOUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5 14.5 12 10 7.5M14.5 12h-10"/></svg>'
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const text = () => STR[currentLang()] ?? STR.en

// Session of the Space menu (web /space/apps and the apps' launcher), the only
// place where it is opened or closed. Signed in, `chip` shows the account at
// the top of the menu with its sign-out button; signed out, the host hides the
// menu (`onUser(null)`) and `login` shows a centered card with only Google.
// `watch` subscribes to the signed-in user and returns an unsubscribe function.
export function mountAccount({ chip, login, logo = '', watch, signIn, signOut, isAllowed = () => true, onUser = () => {} }) {
  let user = null
  let ready = false
  let busy = false

  function render() {
    const s = text()
    chip.classList.add('sp-account')
    login.classList.add('sp-login')
    if (!user) {
      chip.innerHTML = ''
      if (!ready) { login.innerHTML = ''; return }
      login.innerHTML = `
        <div class="sp-login__card">
          ${logo ? `<img class="sp-login__logo" src="${esc(logo)}" alt="">` : ''}
          <h1>${esc(s.loginTitle)}</h1>
          <p>${esc(s.loginDesc)}</p>
          <button type="button" class="sp-login__google" data-account="signin">${GOOGLE}<span>${esc(s.signIn)}</span></button>
        </div>`
      return
    }
    login.innerHTML = ''
    const name = user.displayName || user.email || ''
    const photo = user.photoURL
      ? `<img class="sp-account__avatar" src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">`
      : `<span class="sp-account__avatar">${esc(name[0] ?? '?')}</span>`
    chip.innerHTML = `
      ${photo}
      <span class="sp-account__text"><b>${esc(name)}</b><small>${esc(isAllowed(user) ? user.email : s.unauthorized)}</small></span>
      <button type="button" class="sp-account__out" data-account="signout" title="${esc(s.signOut)}" aria-label="${esc(s.signOut)}">${LOGOUT}<span>${esc(s.signOut)}</span></button>`
  }

  async function onClick(e) {
    const b = e.target.closest('[data-account]')
    if (!b || busy) return
    busy = true
    try { await (b.dataset.account === 'signin' ? signIn() : signOut()) } catch (err) { console.warn(err) }
    busy = false
  }
  chip.addEventListener('click', onClick)
  login.addEventListener('click', onClick)

  const stop = watch(u => { user = u; ready = true; render(); onUser(u) })
  const onLang = () => render()
  window.addEventListener('langchanged', onLang)
  render()
  return () => { stop?.(); window.removeEventListener('langchanged', onLang) }
}
