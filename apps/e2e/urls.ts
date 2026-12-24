// Ports à part : les tests tournent à côté de `pnpm dev`. `localhost` partout, pour que le cookie de
// session posé par l'API soit envoyé par l'app.
export const API_URL = 'http://localhost:3109'
export const SITE_URL = 'http://localhost:3110'
export const APP_URL = 'http://localhost:3111'
export const MAILPIT_URL = 'http://localhost:8025'

/** Effacée et recréée à chaque lancement (reset-db.mjs), jamais la base de dev. */
export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://lucko:lucko@localhost:5469/lucko_e2e?schema=public'
