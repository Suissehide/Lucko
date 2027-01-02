# Lucko

Trouver des joueurs et des lieux pour jouer aux TCG et aux jeux de société, près de chez soi.

Monorepo TypeScript : app mobile (Expo), site public (Next.js), API (NestJS + PostgreSQL/PostGIS via Prisma), code partagé.

```
lucko/
├── apps/
│   ├── api/        → API NestJS, Prisma (schéma, migrations, seed)        http://lucko.localhost:3009
│   ├── web/        → site public Next.js (SEO : ville, lieux, événements)   http://lucko.localhost:3010
│   └── mobile/     → app Expo iOS / Android (+ back-office lieu)            Expo : http://lucko.localhost:8089
├── packages/
│   ├── shared/         → types, schémas Zod, constantes, règles (LK…)
│   └── design-system/  → design system « Plateau pop » (tokens + composants RN, mobile et web)   catalogue : /design-system
├── deploy/             → tout Docker : stack locale, Dockerfiles, déploiement Dokploy, scripts
├── biome.json          → lint + format (remplace ESLint et Prettier)
├── turbo.json          → orchestration des tâches
└── lefthook.yml        → hooks Git (Biome + format des commits)
```

## Prérequis

- **Node.js 22** (`nvm use` lit `.nvmrc`)
- **pnpm** via Corepack : `corepack enable` (la version est fixée dans `package.json`)
- **Docker** (pour PostgreSQL en local)
- Pour l'app : **Expo Go** sur ton téléphone, ou un simulateur iOS / émulateur Android
- VS Code : installer les extensions recommandées (Biome, Prisma, Expo)

## Démarrer

```bash
corepack enable
pnpm install                 # installe tout + les hooks Git
cp .env.example .env         # variables locales (ne jamais committer .env)
pnpm db:up                   # lance PostgreSQL/PostGIS et Mailpit
pnpm db:migrate              # crée/applique les migrations
pnpm db:seed                 # jeux, lieux OSM (premier lancement), données fictives et comptes de test
pnpm dev                     # API + site + Expo en parallèle
```

Lancer une seule app : `pnpm dev:api`, `pnpm dev:web`, `pnpm dev:mobile`.

Vérifier que tout marche : http://lucko.localhost:3009/health doit répondre `{"status":"ok","database":"up"}`, et http://lucko.localhost:3009/games lister les jeux.

> **Adresse locale unique : `lucko.localhost`** (API `:3009`, site `:3010`, Expo `:8089`, Mailpit `:8025`, console S3 `:9001`), jamais `localhost` ni `127.0.0.1` : les cookies de session et le CORS sont réglés sur ce nom. Il se résout tout seul vers la machine (navigateurs, Node, simulateur iOS), sans toucher à `/etc/hosts`.
>
> Sur un téléphone physique, mets l'IP locale de ton ordinateur dans `EXPO_PUBLIC_API_URL` (pas `lucko.localhost`, que seul l'ordinateur résout).

## Commandes utiles

| Commande | Rôle |
|---|---|
| `pnpm check` / `pnpm check:fix` | Lint + format Biome (vérifier / corriger) |
| `pnpm typecheck` | Vérification TypeScript de tous les paquets |
| `pnpm test` | Tests (Vitest) |
| `pnpm build` | Build de tout le monorepo |
| `pnpm db:migrate` | Nouvelle migration après modification de `apps/api/prisma/schema.prisma` |
| `pnpm db:reset` | Repartir d'une base vide (migrations + seed) |
| `pnpm db:studio` | Explorer la base dans le navigateur |
| `pnpm db:down` | Arrêter les conteneurs |
| `pnpm db:restore <fichier>` | Restaurer une sauvegarde dans la base locale |
| `pnpm api:generate` | Régénérer l'OpenAPI et le client typé (`packages/api-client`) après un changement de route |

## API : ajouter une route

Documentation interactive en dev : http://lucko.localhost:3009/docs (OpenAPI brut : `/openapi.json`).

1. **Schémas dans `packages/shared`** (Zod) : ce que l'API reçoit et ce qu'elle renvoie, partagés avec l'app.
2. **Contrôleur** : `@ZodBody(schema)` valide le corps (400 détaillé sinon), `@ZodResponse(schema)` documente la réponse **et retire tout champ non déclaré** (rien ne fuit par erreur). Voir `apps/api/src/common/zod.ts`.
3. **Permissions** : toute route exige un utilisateur connecté par défaut ; `@Public()` pour l'ouvrir, `@Roles('ADMIN')` pour la restreindre, `@CurrentUser()` pour lire l'utilisateur (`apps/api/src/auth/`). Les règles fines (mineurs, staff d'un lieu, hôte d'une room) vont dans des guards dédiés, avec des tests.
4. `pnpm api:generate` (la CI échoue si le client n'est pas à jour), puis côté app une requête ou une mutation TanStack Query dans `apps/mobile/src/queries/` (voir `CONTRIBUTING.md`, « App : données de l'API »).

> **Connexion** : Better Auth (`apps/api/src/auth/better-auth.ts`), routes sous `/api/auth/*` (inscription et connexion e-mail + mot de passe, Apple, Google), session en cookie stockée dans Postgres ; côté app, `authClient` (`apps/mobile/src/lib/auth.ts`). Apple et Google ne s'activent que si leurs variables sont renseignées (voir `.env.example`). Après une première connexion Apple / Google, l'app demande la date de naissance (`POST /me/birth-date`).
>
> En dev, l'en-tête `x-dev-user-id: <id d'un User>` connecte aussi un compte du seed (`DEV_AUTH_HEADER=true`, refusé en production). Bouton « Authorize » dans `/docs`. Le seed (fictif, dates recalculées à chaque `pnpm db:seed`) crée 5 lieux bordelais, une vingtaine d'événements, des rooms à venir et passées, et des comptes de test qui se connectent dans l'app par e-mail :
>
> | E-mail | Mot de passe | Id (`x-dev-user-id`) | Pour tester |
> |---|---|---|---|
> | `player@lucko.dev` | `Player123!` | `joueur-demo` | Joueur complet : profil, LK, parties à venir et historique |
> | `admin@lucko.dev` | `Admin123!` | `admin-demo` | Admin Lucko |
> | `staff@lucko.dev` | `Staff123!` | `staff-demo` | Gérant du Dé Fêlé |
> | `mineur@lucko.dev` | `Mineur123!` | `mineur-demo` | Joueur de 16 ans |
> | `nouveau@lucko.dev` | `Nouveau123!` | `nouveau-demo` | Compte neuf : l'app ouvre l'onboarding |
>
> Les autres joueurs (`maya@lucko.dev`, `sam@lucko.dev`…) n'ont pas de mot de passe.

## API : limites anti-abus

Constantes dans `packages/shared/src/limits.ts`. Au-delà : réponse 429 avec un message affichable tel quel.

| Limite | Compte normal | Compte de moins de 48 h |
|---|---|---|
| Rooms à venir par hôte | 5 | 3 |
| Rooms créées en 24 h | 10 | 5 |
| Demandes de participation en 24 h | 30 | 10 |
| Messages par minute | 20 | 10 |

- **Chat** : au plus 5 messages en 10 s, le même texte au plus 2 fois par minute, 1000 caractères.
- **Débit global** (`@nestjs/throttler`, `apps/api/src/auth/rate-limit.guard.ts`) : 300 requêtes par minute et par route, par joueur (par IP sans compte). `@Throttle()` resserre une route, `@SkipThrottle()` l'exempte. Compteurs en mémoire, valables pour une seule instance d'API. L'IP vient de `X-Forwarded-For`, posé par Traefik (`trust proxy` dans `main.ts`).
- **Connexion et inscription** : limites de Better Auth, par IP, en production seulement.
- **E-mail confirmé** : `@VerifiedEmail()` réserve une route aux adresses confirmées (créer une room, écrire dans un chat), 403 `EMAIL_NOT_VERIFIED` sinon. Lien valable 24 h, 3 renvois par heure. En dev, l'e-mail est dans Mailpit. Les adresses jetables sont refusées à l'inscription.
- **Captcha** : Cloudflare Turnstile sur l'inscription par e-mail, le mot de passe oublié (plugin `captcha` de Better Auth) et la liste d'attente (`CaptchaGuard`). Jeton dans l'en-tête `x-captcha-response`, fourni par `<Captcha>` du design system : invisible, sauf si Cloudflare demande une action. Actif seulement si `TURNSTILE_SECRET_KEY` est posée. Mise en route : `docs/exploitation.md`.
- **Journal** : chaque 429 d'un joueur connecté est compté dans la table `AbuseEvent` (joueur, route, jour), gardée 90 jours. Comptes à surveiller : `SELECT "userId", sum(count) FROM "AbuseEvent" GROUP BY 1 ORDER BY 2 DESC;`

## API : temps réel

Socket.IO sur le même port que l'API (`apps/api/src/realtime/realtime.gateway.ts`). Contrat Zod dans `packages/shared/src/schemas/realtime.ts`.

- **Connexion** : réservée aux joueurs connectés, refusée sinon (`connect_error` « Connexion requise »). Sur le web, le cookie de session part tout seul ; sur téléphone, l'app l'envoie dans `auth.cookie` (et `auth.devUserId` en dev, comme `x-dev-user-id`).
- **Canaux** : `{ type, id }`, avec `type` dans `room`, `event`, `room-chat` ou `event-chat` (chat, LKO-80).

| Message | Sens | Charge utile | Effet |
|---|---|---|---|
| `watch` | app → API | `{ type, id }` | Suivre un canal. Accusé `true`, ou `false` si le joueur n'y a pas droit |
| `unwatch` | app → API | `{ type, id }` | Ne plus suivre |
| `changed` | API → app | `{ type, id }` | La fiche a changé : l'app la recharge par HTTP |
| `chat:message` | API → app | `{ channel, message }` | Nouveau message (pas envoyé aux joueurs bloqués par l'auteur ou qui l'ont bloqué) |
| `chat:deleted` | API → app | `{ channel, messageId }` | Message supprimé |
| `chat:typing` | app → API → app | `{ channel }` puis `{ channel, pseudo }` | Saisie en cours, relayée aux autres lecteurs |

- **Droits** : une room seulement pour son hôte et ses joueurs (acceptés, en attente, liste d'attente), règles mineurs comprises. Un joueur qui part, est retiré ou refusé quitte le canal. Un événement pour tout joueur connecté qui peut le voir (âge minimum).
- `changed` ne porte aucune donnée : la fiche dépend de qui la lit (pseudos, candidatures). Les services l'émettent après le commit : `this.realtime.changed({ type: 'room', id })`.
- **Chat** : membres seulement (hôte et joueurs acceptés d'une room, inscrits et staff du lieu d'un événement), même règle que l'API HTTP (`apps/api/src/chat/chat.access.ts`). Quitter la room retire aussi du chat. L'envoi passe par HTTP (`POST /chats/:type/:id/messages`), le socket ne fait que diffuser.
- **Côté app** : `useRealtime(channel, queryKey, enabled)` (`apps/mobile/src/lib/realtime.ts`), déjà branché dans `useRoomQuery` et `useEventQuery` ; `useChannel` pour écouter d'autres événements (chat).
- **Nouveau canal** (chat, tournois) : ajouter le type à `channelSchema`, sa règle d'accès dans `canWatch`, puis émettre depuis le service.
- Une seule instance d'API : pour en lancer plusieurs, ajouter l'adaptateur Redis (`@socket.io/redis-adapter`), sinon un message émis par une instance n'atteint pas les clients des autres.

## Base de données

- Schéma : `apps/api/prisma/schema.prisma`. Client Prisma généré dans `apps/api/src/generated/` (non versionné). Depuis Prisma 7, `migrate dev` ne régénère plus le client tout seul : les scripts `db:migrate`, `db:seed` et `pnpm dev` le font pour toi ; sinon `pnpm db:generate`.
- **Toute modification du schéma passe par une migration** (`pnpm db:migrate --name ma_modif`) committée avec le code.
- PostGIS : la colonne `Venue.location` est de type `geography` (non géré nativement par Prisma) ; les requêtes géographiques passent par `$queryRaw`.

## Ajouter une dépendance

```bash
pnpm --filter @lucko/api add nom-du-paquet
pnpm --filter @lucko/mobile exec expo install nom-du-paquet   # côté Expo : toujours via expo install
```

## Docker

Tout ce qui concerne Docker est dans `deploy/` :

```
deploy/
├── compose.yaml                  → stack locale (profils db, backend, frontend)
├── api/Dockerfile                → image de production de l'API (+ Dockerfile.dockerignore)
├── web/Dockerfile                → image de production du site (+ Dockerfile.dockerignore)
├── app/Dockerfile                → version web de l'app Expo, servie par nginx (+ nginx.conf)
├── dokploy/
│   └── docker-compose.dokploy.yml → déploiement Dokploy
├── .env.example                  → variables du déploiement Dokploy
└── scripts/restore-db-dump.sh    → restaurer une sauvegarde dans la base locale
```

**En local**
- `pnpm db:up` : profil `db`, PostgreSQL/PostGIS (port `5469`, modifiable avec `POSTGRES_PORT`) et Mailpit (http://lucko.localhost:8025). L'API et le site tournent avec `pnpm dev`.
- `pnpm docker:up` : profils `db` + `backend` + `frontend`, l'API (port 3000) et le site (port 3010) avec les images de production, pour vérifier un build avant de pousser.
- `pnpm db:restore <fichier>` : remplace la base locale par une sauvegarde (par ex. téléchargée depuis Dokploy).

**Déploiement avec Dokploy** : deux services Compose sur le même fichier, `lucko-staging` et `lucko-production`.
1. Dokploy › Create Service › **Compose** › dépôt `Suissehide/Lucko`, branche `main`, *Compose Path* `./deploy/dokploy/docker-compose.dokploy.yml`. Désactiver **Autodeploy** : c'est la CI qui déclenche les déploiements.
2. Onglet **Environment** : recopier `deploy/.env.example` avec les vraies valeurs, propres à chaque environnement (`APP_IMAGE_NAME=lucko-staging` pour le staging, secrets et domaines distincts).
3. Onglet **Domains** : un domaine pour `api` (port 3000), un pour `web` (port 3000) et un pour `app` (port 80), HTTPS activé. Le domaine de l'app doit figurer dans `CORS_ORIGINS`.
4. Les migrations Prisma en attente s'appliquent au démarrage de l'API.
5. Les variables `NEXT_PUBLIC_*` et `EXPO_PUBLIC_*` sont figées au build : relancer un Deploy après les avoir changées.
6. Sauvegardes : le service `postgres-backup` fait un `pg_dump` quotidien (7 jours, 4 semaines, 6 mois) dans le volume `postgres-backups`. Copie hors serveur à ajouter.

**CI/CD** (`.github/workflows/deploy.yml`)
- Staging : déployé automatiquement à chaque CI verte sur `main`.
- Production : Actions › **Deploy** › *Run workflow* sur `main`.
- Configuration GitHub (Settings › Environments) : deux environnements `staging` et `production` (ajouter des *required reviewers* sur `production` si besoin), chacun avec les variables `DOKPLOY_URL` (ex. `https://dokploy.exemple.fr`) et `DOKPLOY_COMPOSE_ID` (dans l'URL du service Dokploy) et le secret `DOKPLOY_API_KEY` (Dokploy › Settings › Profile › API/CLI).

**Apps iOS / Android (EAS)** : build et envoi aux stores dans le cloud d'Expo, rien à installer sur le serveur.
- Une seule fois, depuis `apps/mobile` : `npx eas-cli login`, `npx eas-cli init` (lie le projet, indispensable aux push), puis `npx eas-cli update:configure` (URL des mises à jour OTA).
- URL de l'API par environnement EAS (`preview` → API de staging, `production` → API de prod) : `npx eas-cli env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.exemple.fr --visibility plaintext` (idem pour `EXPO_PUBLIC_SITE_URL`).
- Identifiants des stores pour `--auto-submit` : `npx eas-cli credentials` (clé API App Store Connect, compte de service Google Play).
- GitHub : secret `EXPO_TOKEN` (expo.dev › Access tokens) au niveau du dépôt.
- `.github/workflows/mobile.yml` : mise à jour OTA du canal `preview` après chaque CI verte sur `main` ; Actions › **Mobile** › *Run workflow* pour la production, `update` (OTA, quelques minutes, JS seulement) ou `build` (nouveau binaire envoyé à TestFlight et au test interne Play Store).
- Un nouveau `build` est nécessaire dès que le code natif change (module natif, permission, plugin) : la *runtime version* (empreinte du natif) empêche une OTA d'atteindre un binaire incompatible.

## Contribuer

Voir [CONTRIBUTING.md](CONTRIBUTING.md). Tickets : espace Notion Lucko. Documentation : vault Obsidian Qwetle, `05-Technique/TCG/`.
