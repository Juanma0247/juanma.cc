import './base.css'
import '../src/lib/notes/notes.css'
import '../src/lib/keys/keys.css'
import { ready } from '../src/lib/keys/crypto.js'
import { Keychain } from '../src/lib/keys/keychain.js'
import { Vault } from '../src/lib/keys/vault.js'
import { currentLang } from '../src/lib/keys/i18n.js'
import { mountKeys } from '../src/lib/keys/ui.js'
import { host } from './hosts.js'
import { local } from './local.js'
import { remote, session, vaultApi } from './remote.js'

// Keys lives alone in its own address (keys.juanma.cc): nothing of the site or
// of the other tools shares its page, its storage or its session.
document.documentElement.lang = currentLang()
document.documentElement.classList.add(`is-${host.id}`)
if (window.top !== window) throw new Error('framed')
// The hosting service also answers at an address of its own: only one is used,
// because the fingerprint registered in one does not work in the other.
if (/\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) {
  location.replace('https://keys.juanma.cc/')
  await new Promise(() => {})
}
await ready()

// The space is read once the account is known, and forgotten when it leaves.
const keychain = new Keychain({ remote, local, device: host.device, boot: host.boot })
const again = async () => session.signIn(await host.identity())
const vault = new Vault({ api: vaultApi, local, name: host.name, phone: host.vaultPhone ?? null, reader: host.vaultReader && await host.device.available() ? host.vaultReader : null, account: { signed: session.signed, again } })
const ui = mountKeys(document.getElementById('tool-keys'), {
  keychain,
  vault,
  host: {
    ...host,
    arrival: await host.arrival?.(),
    online: session.online,
    supported: () => host.device.available(),
    signIn: again,
    signOut: () => session.signOut(),
  },
})
window.keysBack = ui.back
window.keysOff = ui.lockVault
host.onLock?.(() => ui.lock())
session.onConnection(() => ui.refresh())

const answer = host.returning()
if (answer) await session.signIn(answer).catch(console.warn)
let started = false
session.watch(async user => {
  if (user && !started) { started = true; await keychain.start() }
  if (!user && started) { started = false; keychain.dispose() }
  ui.setUser(user)
})
