import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { appleClientSecret } from './apple-secret'

/**
 * Génère `APPLE_CLIENT_SECRET`, à refaire avant son expiration (6 mois) :
 * `pnpm --filter @lucko/api apple:secret --team <Team ID> --key <Key ID> --client fr.lucko.app.signin --p8 <AuthKey_XXX.p8>`
 */
const { values } = parseArgs({
  options: {
    team: { type: 'string' },
    key: { type: 'string' },
    client: { type: 'string' },
    p8: { type: 'string' },
  },
})

if (!values.team || !values.key || !values.client || !values.p8) {
  console.error(
    'Usage : --team <Team ID> --key <Key ID> --client <Services ID> --p8 <chemin du .p8>',
  )
  process.exit(1)
}

const { token, expiresAt } = appleClientSecret({
  teamId: values.team,
  keyId: values.key,
  clientId: values.client,
  // pnpm --filter lance le script dans apps/api : chemin relatif au dossier d'où la commande est tapée
  privateKey: readFileSync(resolve(process.env.INIT_CWD ?? '.', values.p8), 'utf8'),
})
console.log(`APPLE_CLIENT_SECRET=${token}`)
console.error(`Expire le ${expiresAt.toLocaleDateString('fr-FR')} : à régénérer avant.`)
