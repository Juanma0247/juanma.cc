import type { APIRoute } from 'astro'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { ALLOWED_EMAILS, FIREBASE_CONFIG } from '../../lib/notes/config.js'
import { Refused, createVaultServer } from '../../lib/keys/vault-server.js'
import { KeysError } from '../../lib/keys/crypto.js'
import { notifyPhones } from '../../lib/server/admin'
import { database } from '../../lib/server/database'

export const prerender = false

// The server of the Vault of Keys: everything it decides is in
// lib/keys/vault-server.js, and here it gets its database, its mail and its
// notifications. Only the page of Keys may call it from a browser.
const ORIGIN = 'https://keys.juanma.cc'
const [OWNER] = ALLOWED_EMAILS
const MAX = 3_000_000
const RECENT = 5 * 60
const HEADERS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  'Vary': 'Origin',
}
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' } })

// Only the personal account, like in database.rules.json.
async function who(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  try {
    const app = getApps().find(a => a.name === 'owner-check') ?? initializeApp({ projectId: FIREBASE_CONFIG.projectId }, 'owner-check')
    const user = await getAuth(app).verifyIdToken(token)
    if (!user.email_verified || user.email?.toLowerCase() !== OWNER) return null
    return { recent: Date.now() / 1000 - user.auth_time < RECENT }
  } catch { return null }
}

const MAILS = {
  code: {
    es: { subject: 'Código para abrir la Bóveda', text: (code: string) => `Tu código para abrir la Bóveda de Keys es:\n\n${code}\n\nSirve una sola vez y vence en 10 minutos. Si no lo pediste, no hagas nada: sin tu teléfono y tu frase no abre.` },
    en: { subject: 'Code to open the Vault', text: (code: string) => `Your code to open the Vault of Keys is:\n\n${code}\n\nIt works once and expires in 10 minutes. If you did not ask for it, do nothing: without your phone and your phrase it opens nothing.` },
  },
  paper: (name: string) => ({ subject: 'La Bóveda se abrió con los códigos en papel', text: `La Bóveda de Keys se abrió con los dos códigos en papel desde: ${name}.\n\nSi no fuiste tú, ábrela desde tu teléfono, cambia la frase y los códigos, y cambia las contraseñas que guardas en ella.` }),
}

async function mail({ to, kind, code = '', name = '', lang = 'es' }: { to: string, kind: string, code?: string, name?: string, lang?: string }) {
  const own = kind === 'code' ? MAILS.code[lang === 'en' ? 'en' : 'es'] : null
  const message = own ? { subject: own.subject, text: own.text(`${code.slice(0, 4)} ${code.slice(4)}`) } : MAILS.paper(name)
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Keys <keys@mail.juanma.cc>', to: [to], ...message }),
    signal: AbortSignal.timeout(10000),
  })
  if (res.ok) return
  console.error('keys mail:', res.status, (await res.text()).slice(0, 300))
  if (kind === 'code') throw new Refused('mail', 502)
}

const PUSHES: Record<string, (name: string) => { title: string, body: string }> = {
  ask: name => ({ title: 'Solicitud para abrir la Bóveda', body: `Desde ${name}. Toca para responder.` }),
  open: name => ({ title: 'Bóveda abierta', body: `Se abrió en ${name}.` }),
  register: name => ({ title: 'Equipo registrado en la Bóveda', body: `${name}. Si no fuiste tú, retíralo desde tu teléfono.` }),
  paper: name => ({ title: 'Bóveda abierta con los códigos en papel', body: `Se abrió en ${name}.` }),
}

// A notice that does not arrive must not stop what was being done.
async function push({ kind, name }: { kind: string, name: string }) {
  try {
    const chat = database('chat')
    const gone = await notifyPhones(await chat.get('devices'), { ...PUSHES[kind](name), channel: 'keys', tag: `keys-${kind}`, data: { kind: 'keys', id: kind } })
    await Promise.all(gone.map(id => chat.update(`devices/${id}`, () => null)))
  } catch (err) { console.error('keys push:', err) }
}

let handle: ReturnType<typeof createVaultServer> | undefined

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: HEADERS })

export const POST: APIRoute = async ({ request }) => {
  try {
    if (Number(request.headers.get('content-length') ?? MAX + 1) > MAX) return reply({ error: 'format' }, 413)
    const raw = await request.text()
    if (raw.length > MAX) return reply({ error: 'format' }, 413)
    handle ??= createVaultServer({ store: database('keys/vault'), mail, push, owner: OWNER })
    return reply(await handle(JSON.parse(raw), await who(request)))
  } catch (err) {
    if (err instanceof Refused) return reply({ error: err.code }, err.status)
    if (err instanceof KeysError || err instanceof SyntaxError) return reply({ error: 'format' }, 400)
    console.error('keys:', err)
    return reply({ error: 'server' }, 502)
  }
}
