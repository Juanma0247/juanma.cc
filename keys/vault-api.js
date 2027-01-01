import { KeysError } from '../src/lib/keys/crypto.js'

// The server of the Vault (src/pages/api/keys.ts), which lives in the site.
const API = 'https://juanma.cc/api/keys'

export const createVaultApi = getToken => async (op, body) => {
  const token = await getToken()
  let res
  try {
    res = await fetch(API, {
      method: 'POST',
      credentials: 'omit',
      keepalive: op === 'close',
      signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...body, op }),
    })
  } catch { throw new KeysError('offline') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new KeysError(data.error ?? 'server')
  return data
}
