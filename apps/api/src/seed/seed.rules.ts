/**
 * Périmètres du seed, du plus petit au plus large : chacun contient le précédent.
 * - `games` : catalogue des jeux et formats ;
 * - `venues` : + lieux OSM (premier import seulement, la tâche mensuelle prend ensuite le relais) ;
 * - `demo` : + faux lieux, événements, rooms et comptes de test `*@lucko.dev` aux mots de passe connus ;
 *   jamais en production (voir allowedSeedMode).
 */
export const SEED_MODES = ['games', 'venues', 'demo'] as const

export type SeedMode = (typeof SEED_MODES)[number]

export function isSeedMode(value: string): value is SeedMode {
  return (SEED_MODES as readonly string[]).includes(value)
}

/**
 * Périmètre réellement lancé : en production, `demo` se réduit à `venues`. Les comptes de test ont des mots
 * de passe publics, dont un admin. `environment` et non NODE_ENV : le staging tourne aussi avec
 * NODE_ENV=production et garde ses données de test.
 */
export function allowedSeedMode(mode: SeedMode, environment: string): SeedMode {
  return mode === 'demo' && environment === 'production' ? 'venues' : mode
}

/** Étapes à lancer pour un périmètre. */
export function seedPlan(mode: SeedMode) {
  return { games: true, venues: mode !== 'games', demo: mode === 'demo' }
}
