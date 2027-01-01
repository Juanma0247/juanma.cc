import { KeysError, b64, random, unb64 } from '../src/lib/keys/crypto.js'
import { hello, helloSigner } from '../src/lib/keys/hello.js'
import { currentLang } from '../src/lib/keys/i18n.js'

const es = currentLang() === 'es'
const CLEAR = 30000

// ---------- web: keys.juanma.cc in a browser ----------
const CLIENT_ID = '859606265564-29podo1f5rtigsqrjs2g1o3ijp3v5n1q.apps.googleusercontent.com'
const PENDING = 'keys-signin'

// Google answers with the identity in the address of this same page, so no
// script of theirs runs here.
function askGoogle() {
  const [state, nonce] = [b64(random(24)), b64(random(24))]
  sessionStorage.setItem(PENDING, JSON.stringify({ state, nonce }))
  location.href = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: `${location.origin}/`, response_type: 'id_token', scope: 'openid email profile', prompt: 'select_account', state, nonce,
  })}`
  return new Promise(() => {})
}
function googleAnswer() {
  const got = new URLSearchParams(location.hash.slice(1))
  const asked = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null')
  if (location.hash) history.replaceState(null, '', location.pathname)
  sessionStorage.removeItem(PENDING)
  const idToken = got.get('id_token')
  if (!idToken || !asked || got.get('state') !== asked.state) return null
  try {
    const claims = JSON.parse(new TextDecoder().decode(unb64(idToken.split('.')[1])))
    return claims.nonce === asked.nonce ? { idToken } : null
  } catch { return null }
}

// The browser only lets a focused page touch the clipboard.
let clearTimer = 0
async function copyInBrowser(text, secret) {
  await navigator.clipboard.writeText(text)
  clearTimeout(clearTimer)
  if (!secret) return
  const clear = () => navigator.clipboard.writeText('').catch(() => window.addEventListener('focus', clear, { once: true }))
  clearTimer = setTimeout(clear, CLEAR)
}

function saveInBrowser(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

function browserName() {
  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Safari'
  const system = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : 'Linux'
  return `${browser} ${es ? 'en' : 'on'} ${system}`
}

const web = {
  id: 'web',
  name: browserName(),
  device: hello,
  vaultReader: helloSigner,
  boot: async () => null,
  identity: askGoogle,
  returning: googleAnswer,
  home: () => { location.href = 'https://juanma.cc/space/apps' },
  copy: copyInBrowser,
  print: () => window.print(),
  saveFile: saveInBrowser,
}

// ---------- Windows app: desktop/electron/keys.js ----------
const desktop = bridge => ({
  ...web,
  id: 'desktop',
  name: es ? 'App de Windows' : 'Windows app',
  boot: bridge.boot,
  identity: bridge.signIn,
  returning: () => null,
  home: bridge.home,
  copy: bridge.copy,
  maskWithType: true,
  onLock: bridge.onLock,
})

// ---------- Android app: KeysPlugin.java ----------
function android(cap) {
  const call = (method, options = {}) => cap.nativePromise('Keys', method, options).catch(err => {
    throw new KeysError(['denied', 'device-changed'].includes(err?.code) ? err.code : (console.warn(err), 'device'))
  })
  const owner = ({ alias, pub }, title = 'Keys') => ({
    lock: { alg: 'p256', pub },
    agree: async epk => unb64((await call('agree', { alias, epk: b64(epk), title, cancel: es ? 'Cancelar' : 'Cancel' })).secret),
  })
  const newKey = async kind => call('create', { alias: `keys-${kind}-${b64(random(6))}` })
  // Two keys inside the chip: one opens, and disappears when the phrase is due;
  // the other only guards the code of the paper kit.
  const device = {
    available: async () => (await call('status')).ready,
    async create() {
      const open = await newKey('open')
      const paper = await newKey('paper')
      return { state: { open, paper }, open: owner(open), paper: owner(paper) }
    },
    open: async state => owner(state.open),
    paper: async state => ({
      owner: owner(state.paper),
      async renew() {
        if (state.open) await call('remove', { alias: state.open.alias })
        const open = await newKey('open')
        return { state: { ...state, open }, open: owner(open) }
      },
    }),
    canOpen: state => !!state?.open,
    async forget(state) {
      if (state.open) await call('remove', { alias: state.open.alias })
      return { ...state, open: null }
    },
    async remove(state) {
      for (const key of [state.open, state.paper]) if (key) await call('remove', { alias: key.alias })
    },
  }
  // The share of the Vault that belongs to the phone: its own key in the chip,
  // and the system says what the fingerprint is for.
  const PURPOSE = es ? { open: 'Abrir la Bóveda', approve: 'Aprobar en el otro equipo' } : { open: 'Open the Vault', approve: 'Approve on the other computer' }
  const vaultPhone = {
    async create() {
      const key = await newKey('vault')
      const sign = await newKey('sign')
      return { state: { ...key, sign }, owner: owner(key), pub: sign.pub }
    },
    open: async (state, purpose) => owner(state, PURPOSE[purpose]),
    sign: async (state, bytes) => (await call('sign', { alias: state.sign.alias, data: b64(bytes) })).sig,
    async remove(state) { for (const key of [state, state.sign]) if (key) await call('remove', { alias: key.alias }) },
  }
  return {
    id: 'android',
    name: es ? 'Teléfono' : 'Phone',
    device,
    vaultPhone,
    arrival: async () => (await call('status')).arrival,
    print: () => call('print', { title: 'Keys' }),
    boot: async () => (await call('status')).boot,
    async identity() {
      const { credential } = await cap.nativePromise('FirebaseAuthentication', 'signInWithGoogle', {})
      if (!credential?.idToken) throw new Error('no token')
      return credential
    },
    returning: () => null,
    home: () => call('close'),
    copy: (text, secret) => call('copy', { text, secret }),
    maskWithType: true,
    // A page of Android may have no focus until it is touched.
    present: () => !document.hidden,
  }
}

export const host = window.jmKeys ? desktop(window.jmKeys) : window.Capacitor?.isNativePlatform?.() ? android(window.Capacitor) : web
