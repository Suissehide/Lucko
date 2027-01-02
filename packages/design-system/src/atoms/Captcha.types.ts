import type { Ref } from 'react'

export interface CaptchaHandle {
  /**
   * Fait la vérification et renvoie l'en-tête à joindre à la requête. Un jeton ne sert qu'une fois : à
   * appeler à chaque envoi. Vide si la vérification échoue, l'API refuse alors la requête.
   */
  headers(): Promise<Record<string, string>>
}

export interface CaptchaProps {
  /** Clé de site Turnstile ; sans clé, pas de vérification (dev, tests). */
  siteKey?: string
  ref: Ref<CaptchaHandle>
}

export const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export const captchaHeaders = (token?: string): Record<string, string> =>
  token ? { 'x-captcha-response': token } : {}
