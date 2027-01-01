import { initializeApp } from 'firebase/app'
import { initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, signInWithCredential, signOut, GoogleAuthProvider } from 'firebase/auth'
import { forceWebSockets, getDatabase, onValue, ref, update } from 'firebase/database'
import { ALLOWED_EMAILS, FIREBASE_CONFIG } from '../src/lib/notes/config.js'
import { KeysError } from '../src/lib/keys/crypto.js'
import { createVaultApi } from './vault-api.js'

// Only the personal account: the university administers the other one. The
// rules of the database say the same (database.rules.json).
const [OWNER] = ALLOWED_EMAILS
const PATH = 'keys/quick'

// The other transport adds script tags from the server, which the content
// policy of this page does not allow.
forceWebSockets()
const app = initializeApp(FIREBASE_CONFIG)
// No popup resolver: it would load a script from Google into this page.
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence })
const db = getDatabase(app)
let online = false

export const session = {
  online: () => online,
  watch: cb => onAuthStateChanged(auth, user => cb(!user ? null : user.emailVerified && user.email?.toLowerCase() === OWNER ? user : false)),
  signIn: ({ idToken, accessToken }) => signInWithCredential(auth, GoogleAuthProvider.credential(idToken, accessToken ?? null)),
  signOut: () => signOut(auth),
  onConnection: cb => onValue(ref(db, '.info/connected'), snap => { online = snap.val() === true; cb(online) }),
}

const signed = () => auth.currentUser?.emailVerified === true && auth.currentUser.email?.toLowerCase() === OWNER
// The session of the account travels when there is one; a computer without it
// enters with a code.
export const vaultApi = createVaultApi(async () => (signed() ? auth.currentUser.getIdToken().catch(() => null) : null))
session.signed = signed

export const remote = {
  online: () => online,
  watch: (onData, onError) => onValue(ref(db, PATH), snap => onData(snap.val()), onError),
  async save(updates) {
    try { await update(ref(db, PATH), updates) } catch (err) {
      throw new KeysError(/permission.denied/i.test(`${err?.code} ${err?.message}`) ? 'conflict' : 'offline')
    }
  },
}
