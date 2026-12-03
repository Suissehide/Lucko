/**
 * Périmètres du seed, du plus petit au plus large : chacun contient le précédent.
 * - `games` : catalogue des jeux et formats ;
 * - `venues` : + lieux OSM (premier import seulement, la tâche mensuelle prend ensuite le relais) ;
 * - `demo` : + faux lieux, événements, rooms et comptes de test `*@lucko.dev` aux mots de passe connus.
 */
export const SEED_MODES = ['games', 'venues', 'demo'] as const

export type SeedMode = (typeof SEED_MODES)[number]

export function isSeedMode(value: string): value is SeedMode {
  return (SEED_MODES as readonly string[]).includes(value)
}

/** Étapes à lancer pour un périmètre. */
export function seedPlan(mode: SeedMode) {
  return { games: true, venues: mode !== 'games', demo: mode === 'demo' }
}
