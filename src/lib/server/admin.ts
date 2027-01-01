import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'
import { FIREBASE_CONFIG } from '../notes/config.js'

// The app with the credentials of the server. It is looked up by its name:
// owner.ts keeps another one, without credentials, in the same process.
const NAME = '[DEFAULT]'
export const adminApp = () => getApps().find(a => a.name === NAME)
  ?? initializeApp({ credential: applicationDefault(), databaseURL: FIREBASE_CONFIG.databaseURL, projectId: FIREBASE_CONFIG.projectId })

const GONE = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']

// Sends one notification to every phone and returns the ids of those that no
// longer exist.
export async function notifyPhones(devices: Record<string, { token: string }> | null, message: { title: string, body: string, channel: string, tag: string, data: Record<string, string> }) {
  const list = Object.entries(devices ?? {})
  if (!list.length) return []
  const res = await getMessaging(adminApp()).sendEachForMulticast({
    tokens: list.map(([, d]) => d.token),
    notification: { title: message.title, body: message.body },
    data: message.data,
    android: { priority: 'high', notification: { channelId: message.channel, tag: message.tag } },
  })
  return res.responses.flatMap((r, i) => {
    if (r.success) return []
    console.error('push:', r.error?.code)
    return GONE.includes(r.error?.code ?? '') ? [list[i][0]] : []
  })
}
