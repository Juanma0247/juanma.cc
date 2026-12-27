import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import { FIREBASE_CONFIG, isAllowed } from '../notes/config.js'
import { unreadByOwner, watchLatest, watchPending, watchThreads } from './store.js'

// Chats and comments waiting for the owner, for the badge of the tool in the
// Space menu and the desktop notifications: cb({ total, threads, pending,
// latest }), where `latest` (newest published comments) is not counted.
export function watchInbox(firebaseApp, cb) {
  const db = getDatabase(firebaseApp, FIREBASE_CONFIG.databaseURL)
  let stops = []
  const off = () => { stops.forEach(fn => fn()); stops = [] }
  const stopAuth = onAuthStateChanged(getAuth(firebaseApp), user => {
    off()
    let threads = []
    let pending = []
    let latest = []
    const emit = () => cb({ total: threads.length + pending.length, threads, pending, latest })
    if (!isAllowed(user)) { emit(); return }
    const quiet = () => {}
    stops = [
      watchThreads(db, list => { threads = list.filter(unreadByOwner); emit() }, quiet),
      watchPending(db, list => { pending = list; emit() }, quiet),
      watchLatest(db, list => { latest = list; emit() }, quiet),
    ]
  })
  return () => { stopAuth(); off() }
}
