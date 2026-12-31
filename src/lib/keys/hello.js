import { KeysError, b64, derive, hash, lockFromSecret, random, unb64 } from './crypto.js'

// Windows Hello (or the fingerprint of a Mac) as the key of this device. The
// PRF extension of WebAuthn makes the security chip answer a fixed value for a
// fixed question, only after the fingerprint. Nothing useful is stored: `state`
// holds the credential id and a random share that forgetting makes disappear.
const rp = () => ({ id: location.hostname, name: 'Keys' })
const questions = async () => ({ first: await hash('device', 'open'), second: await hash('device', 'paper') })
const fail = code => { throw new KeysError(code) }

async function ask(run) {
  try { return await run() } catch (err) {
    if (err instanceof KeysError) throw err
    console.warn(`${err?.name}: ${err?.message}`)
    return fail(err?.name === 'NotAllowedError' || err?.name === 'AbortError' ? 'denied' : 'device')
  }
}

function answers(credential) {
  const got = credential?.getClientExtensionResults?.().prf?.results
  if (!got?.first || !got?.second) return null
  return { open: new Uint8Array(got.first), paper: new Uint8Array(got.second) }
}

async function touch(id) {
  const credential = await ask(async () => navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      rpId: rp().id,
      allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }],
      userVerification: 'required',
      extensions: { prf: { eval: await questions() } },
    },
  }))
  return answers(credential) ?? fail('no-prf')
}

const openOwner = async (secret, share) => lockFromSecret(await derive([secret, unb64(share)], 'device/open'))

export const hello = {
  async available() {
    try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable() } catch { return false }
  },

  async create() {
    const credential = await ask(async () => navigator.credentials.create({
      publicKey: {
        rp: rp(),
        user: { id: random(16), name: 'Keys', displayName: 'Keys' },
        challenge: random(32),
        pubKeyCredParams: [-7, -8, -257].map(alg => ({ type: 'public-key', alg })),
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
        extensions: { prf: { eval: await questions() } },
      },
    }))
    const id = b64(new Uint8Array(credential.rawId))
    // Windows only answers the question when signing in, not when registering.
    const secret = answers(credential) ?? await touch(id)
    const share = b64(random(32))
    return { state: { id, share }, open: await openOwner(secret.open, share), paper: lockFromSecret(secret.paper) }
  },

  async open(state) {
    return openOwner((await touch(state.id)).open, state.share)
  },

  async paper(state) {
    const secret = await touch(state.id)
    return {
      owner: lockFromSecret(secret.paper),
      async renew() {
        const share = b64(random(32))
        return { state: { ...state, share }, open: await openOwner(secret.open, share) }
      },
    }
  },

  canOpen: state => !!state?.share,
  async forget(state) { return { ...state, share: null } },
  async remove() {},
}
