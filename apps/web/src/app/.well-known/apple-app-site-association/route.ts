import { SHARE_PATHS } from '@lucko/shared'

// Universal Links iOS (LKO-98) : les liens courts du site s'ouvrent dans l'app. Identifiant d'équipe
// Apple et identifiant de l'app fournis au déploiement (variables d'environnement du site).
const TEAM_ID = process.env.APPLE_TEAM_ID
const BUNDLE_IDS = (process.env.APPLE_BUNDLE_IDS ?? 'fr.lucko.app').split(',')

export const dynamic = 'force-dynamic'

export function GET() {
  if (!TEAM_ID) return new Response('APPLE_TEAM_ID manquant', { status: 404 })
  const components = Object.values(SHARE_PATHS).map((path) => ({ '/': `${path}*` }))
  return Response.json({
    applinks: {
      details: [{ appIDs: BUNDLE_IDS.map((id) => `${TEAM_ID}.${id.trim()}`), components }],
    },
  })
}
