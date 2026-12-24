import { PrismaPg } from '@prisma/adapter-pg'
import { loadEnv } from '../config/env'
import { PrismaClient } from '../generated/prisma/client'
import { importOsmVenues } from '../venues/osm-import'
import { seedDemo } from './demo'
import { seedGames } from './games'
import { allowedSeedMode, isSeedMode, SEED_MODES, seedPlan } from './seed.rules'

/**
 * Remplit la base selon un périmètre (`games`, `venues` ou `demo`, voir seed.rules.ts), donné en
 * argument ou, à défaut, par la variable SEED_MODE. Idempotent : met à jour sans supprimer.
 * Compilé avec l'API, donc lançable dans l'image de production, sans tsx.
 * Dev : `pnpm db:seed` ; conteneur : `node dist/seed/run.js demo`, ou SEED_MODE au démarrage (Dockerfile).
 */
async function main() {
  const env = loadEnv()
  const asked = process.argv[2] ?? env.SEED_MODE
  if (!asked) {
    console.log('Seed : aucun périmètre demandé (SEED_MODE vide), rien à faire')
    return
  }
  if (!isSeedMode(asked)) {
    console.error(`Périmètre de seed inconnu : « ${asked} » (attendu : ${SEED_MODES.join(', ')})`)
    process.exitCode = 1
    return
  }
  const mode = allowedSeedMode(asked, env.SENTRY_ENVIRONMENT ?? env.NODE_ENV)
  if (mode !== asked) {
    console.warn(
      `Seed « ${asked} » refusé en production (comptes de test) : « ${mode} » à la place`,
    )
  }
  const plan = seedPlan(mode)
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) })
  try {
    console.log(`Seed « ${mode} »`)
    await seedGames(prisma)
    console.log('Catalogue des jeux à jour')
    if (plan.venues) await importFirstOsmVenues(prisma)
    if (plan.demo) await seedDemo(prisma)
  } finally {
    await prisma.$disconnect()
  }
}

/**
 * Premier import des lieux OSM, seulement si la base n'en a aucun : les suivants sont faits par la
 * tâche mensuelle. Overpass est un service externe souvent surchargé : un échec n'arrête pas le seed.
 */
async function importFirstOsmVenues(prisma: PrismaClient) {
  const known = await prisma.venue.count({ where: { osmId: { not: null } } })
  if (known > 0) {
    console.log(`Lieux OSM : ${known} déjà en base, import laissé à la tâche mensuelle`)
    return
  }
  try {
    const { created, updated, duplicates, hidden } = await importOsmVenues(prisma)
    console.log(
      `Lieux OSM : ${created} créé(s), ${updated} mis à jour, ${duplicates} doublon(s) ignoré(s), ${hidden} masqué(s)`,
    )
  } catch (error) {
    console.error(
      'Lieux OSM : import en échec, à relancer (node dist/venues/import-osm-venues.js)',
      error,
    )
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
