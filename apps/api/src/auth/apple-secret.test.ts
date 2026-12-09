import { generateKeyPairSync, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { APPLE_SECRET_MAX_SEC, appleClientSecret } from './apple-secret'

describe('appleClientSecret', () => {
  it('signe un JWT ES256 vérifiable avec les champs attendus par Apple', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    const now = new Date('2026-12-04T00:00:00Z')
    const { token, expiresAt } = appleClientSecret({
      teamId: 'TEAM123',
      keyId: 'KEY456',
      clientId: 'fr.lucko.app.signin',
      privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      now,
    })
    const [header = '', payload = '', signature = ''] = token.split('.')
    const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString())

    expect(decode(header)).toEqual({ alg: 'ES256', kid: 'KEY456' })
    expect(decode(payload)).toMatchObject({
      iss: 'TEAM123',
      sub: 'fr.lucko.app.signin',
      aud: 'https://appleid.apple.com',
      exp: now.getTime() / 1000 + APPLE_SECRET_MAX_SEC,
    })
    expect(expiresAt.getTime()).toBe(now.getTime() + APPLE_SECRET_MAX_SEC * 1000)
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${payload}`),
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true)
  })
})
