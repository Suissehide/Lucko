import { expoClient } from '@better-auth/expo/client'
import { inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://lucko.localhost:3009'

/** Réponse 429 de Better Auth, dont le message est en anglais (LKO-22). */
export const TOO_MANY_ATTEMPTS = 'Trop d’essais : attends un peu avant de réessayer.'

/** Clé publique du captcha Turnstile ; absente, l'API ne doit pas avoir de clé secrète non plus. */
export const TURNSTILE_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY
/** Refus du captcha par Better Auth, dont le message est en anglais (LKO-22). */
export const captchaFailed = (error: { code?: string }) =>
  error.code === 'MISSING_RESPONSE' || error.code === 'VERIFICATION_FAILED'
export const CAPTCHA_FAILED = 'La vérification anti-robot a échoué. Réessaie.'

/**
 * Client Better Auth (LKO-9). Sur téléphone, le cookie de session est gardé dans SecureStore
 * et Apple / Google / Discord s'ouvrent dans le navigateur système ; sur le web, cookie classique du navigateur.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { credentials: 'include' },
  plugins: [
    expoClient({
      // `lucko-staging` pour l'appli staging (voir app.config.ts)
      scheme: (Constants.expoConfig?.scheme as string | undefined) ?? 'lucko',
      storagePrefix: 'lucko',
      storage: SecureStore,
    }),
    // Envoyée en AAAA-MM-JJ à l'inscription par e-mail (l'API la valide et la convertit en date)
    inferAdditionalFields({ user: { birthDate: { type: 'string', required: false } } }),
  ],
})
