import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import type { Request } from 'express'
import { loadEnv } from '../config/env'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * Captcha Turnstile d'une route publique (LKO-22), jeton dans `x-captcha-response` comme sur les routes
 * de Better Auth. Sans clé secrète (dev, tests), tout passe. Cloudflare injoignable : requête refusée.
 */
@Injectable()
export class CaptchaGuard implements CanActivate {
  private readonly secret = loadEnv().TURNSTILE_SECRET_KEY

  async canActivate(context: ExecutionContext) {
    if (!this.secret) return true
    const request = context.switchToHttp().getRequest<Request>()
    const response = request.header('x-captcha-response')
    const { success } = response
      ? await fetch(SITEVERIFY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ secret: this.secret, response, remoteip: request.ip }),
          signal: AbortSignal.timeout(10_000),
        })
          .then((res) => res.json() as Promise<{ success?: boolean }>)
          .catch(() => ({ success: false }))
      : { success: false }
    if (success !== true)
      throw new ForbiddenException('La vérification anti-robot a échoué, réessaie')
    return true
  }
}
