import type { ExecutionContext } from '@nestjs/common'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadEnv } from '../config/env'
import type { PrismaClient } from '../generated/prisma/client'
import { createAuth } from './better-auth'
import { CaptchaGuard } from './captcha.guard'

const siteverify = vi.fn()

beforeEach(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://x:x@localhost:1/x')
  vi.stubEnv('BETTER_AUTH_SECRET', 'tests-uniquement-pas-un-vrai-secret')
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret-de-test')
  siteverify.mockReset().mockImplementation(async () => Response.json({ success: false }))
  vi.stubGlobal('fetch', siteverify)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('captcha de Better Auth', () => {
  const post = (path: string, headers = {}) =>
    createAuth({} as PrismaClient, loadEnv(), async () => {}).handler(
      new Request(`${loadEnv().BETTER_AUTH_URL}/api/auth${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: '{}',
      }),
    )

  it.each(['/sign-up/email', '/request-password-reset'])(
    '%s : refusé sans jeton ou avec un jeton invalide',
    async (path) => {
      const missing = await post(path)
      expect(missing.status).toBe(400)
      expect(await missing.json()).toMatchObject({ code: 'MISSING_RESPONSE' })
      const invalid = await post(path, { 'x-captcha-response': 'faux' })
      expect(invalid.status).toBe(403)
      expect(await invalid.json()).toMatchObject({ code: 'VERIFICATION_FAILED' })
    },
  )

  it('pas de captcha à la connexion, ni sans clé secrète', async () => {
    expect(await (await post('/sign-in/email')).text()).not.toContain('MISSING_RESPONSE')
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')
    expect(await (await post('/sign-up/email')).text()).not.toContain('MISSING_RESPONSE')
  })
})

describe('CaptchaGuard', () => {
  const run = (token?: string) =>
    new CaptchaGuard().canActivate({
      switchToHttp: () => ({ getRequest: () => ({ ip: '1.2.3.4', header: () => token }) }),
    } as unknown as ExecutionContext)

  it('refuse sans jeton, avec un jeton refusé ou si Cloudflare ne répond pas', async () => {
    await expect(run()).rejects.toThrow('anti-robot')
    expect(siteverify).not.toHaveBeenCalled()
    await expect(run('faux')).rejects.toThrow('anti-robot')
    siteverify.mockRejectedValue(new Error('réseau'))
    await expect(run('jeton')).rejects.toThrow('anti-robot')
  })

  it('laisse passer un jeton validé par Cloudflare', async () => {
    siteverify.mockImplementation(async () => Response.json({ success: true }))
    await expect(run('jeton')).resolves.toBe(true)
    expect(JSON.parse(siteverify.mock.calls[0]?.[1].body)).toEqual({
      secret: 'secret-de-test',
      response: 'jeton',
      remoteip: '1.2.3.4',
    })
  })

  it('laisse tout passer sans clé secrète', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')
    await expect(run()).resolves.toBe(true)
  })
})
