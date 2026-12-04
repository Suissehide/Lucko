import { createPrivateKey, sign } from 'node:crypto'

/** Durée maximale acceptée par Apple pour le secret client : 6 mois (15 777 000 s). */
export const APPLE_SECRET_MAX_SEC = 15_777_000

const base64url = (value: object | Buffer) =>
  (Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value))).toString('base64url')

/**
 * Secret client de Sign in with Apple (`APPLE_CLIENT_SECRET`) : un JWT ES256 signé avec la clé .p8.
 * `clientId` est le Services ID (ex. fr.lucko.app.signin).
 */
export function appleClientSecret(input: {
  teamId: string
  keyId: string
  clientId: string
  privateKey: string
  now?: Date
}) {
  const iat = Math.floor((input.now ?? new Date()).getTime() / 1000)
  const exp = iat + APPLE_SECRET_MAX_SEC
  const header = base64url({ alg: 'ES256', kid: input.keyId })
  const payload = base64url({
    iss: input.teamId,
    iat,
    exp,
    aud: 'https://appleid.apple.com',
    sub: input.clientId,
  })
  // JWT : signature r||s brute (ieee-p1363), pas le DER par défaut de Node
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), {
    key: createPrivateKey(input.privateKey),
    dsaEncoding: 'ieee-p1363',
  })
  return { token: `${header}.${payload}.${base64url(signature)}`, expiresAt: new Date(exp * 1000) }
}
