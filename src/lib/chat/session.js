import { getApps, initializeApp } from 'firebase/app'
import {
  getAuth, onIdTokenChanged, setPersistence, browserLocalPersistence, GoogleAuthProvider,
  signInAnonymously, signInWithPopup, signInWithCredential, linkWithPopup, updateProfile, signOut,
} from 'firebase/auth'
import { get, getDatabase, ref } from 'firebase/database'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { PATHS } from './config.js'

// Visitors use their own Firebase app instance, so an anonymous session never
// mixes with the session of Space. The owner's browser (flag kept by
// MainLayout) uses the site's session and is recognised without signing in.
const VISITOR_APP = 'visitor'
let current = null

export function openSession() {
  current ??= create()
  return current
}

async function create() {
  const admin = localStorage.getItem('site-is-admin') === '1'
  const app = admin
    ? getApps().find(a => a.name === '[DEFAULT]') ?? initializeApp(FIREBASE_CONFIG)
    : getApps().find(a => a.name === VISITOR_APP) ?? initializeApp(FIREBASE_CONFIG, VISITOR_APP)
  const auth = getAuth(app)
  const db = getDatabase(app, FIREBASE_CONFIG.databaseURL)
  await setPersistence(auth, browserLocalPersistence).catch(() => {})
  await auth.authStateReady()
  const listeners = new Set()
  onIdTokenChanged(auth, async user => {
    await settle(user)
    if (auth.currentUser?.uid === user?.uid) listeners.forEach(fn => fn(user))
  })

  // The database learns about a new session a moment after Auth does; anything
  // asked in between is refused, so wait until it answers as this user.
  async function settle(user) {
    if (!user) return null
    for (let i = 0; i < 15; i++) {
      try {
        await get(ref(db, `${PATHS.threads}/${user.uid}`))
        break
      } catch { await new Promise(r => setTimeout(r, 150)) }
    }
    return user
  }

  // Turns the anonymous session into the Google one, keeping its chat. If that
  // account already has a session of its own, `onConflict` decides.
  async function google(onConflict = async () => true) {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    if (!auth.currentUser?.isAnonymous) return settle((await signInWithPopup(auth, provider)).user)
    try {
      const { user } = await linkWithPopup(auth.currentUser, provider)
      const profile = user.providerData.find(p => p.providerId === 'google.com')
      await updateProfile(user, { displayName: profile?.displayName ?? '', photoURL: profile?.photoURL ?? '' })
      await user.getIdToken(true)
      return user
    } catch (err) {
      if (err?.code !== 'auth/credential-already-in-use') throw err
      const credential = GoogleAuthProvider.credentialFromError(err)
      if (!credential) throw err
      if (!(await onConflict())) return null
      return settle((await signInWithCredential(auth, credential)).user)
    }
  }

  return {
    db,
    get user() { return auth.currentUser },
    get isOwner() { return !!auth.currentUser?.emailVerified && isAllowed(auth.currentUser) },
    ensureUser: async () => auth.currentUser ?? settle((await signInAnonymously(auth)).user),
    google,
    signOut: () => signOut(auth),
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  }
}

export const popupClosed = err => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(err?.code)
