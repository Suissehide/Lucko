import { randomBytes } from 'node:crypto'
import { type BrowserContext, test as base, expect, type Page } from '@playwright/test'
import { API_URL, APP_URL, MAILPIT_URL } from './urls'

export { expect } from '@playwright/test'

/** Tuiles de carte, photos, polices : rien ne sort de la machine, les tests ne dépendent pas d'un service externe. */
const blockExternal = (context: BrowserContext) =>
  context.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  )

export const test = base.extend<{ otherPage: Page }>({
  context: async ({ context }, use) => {
    await blockExternal(context)
    await use(context)
  },
  /** Second navigateur, sans session : un autre joueur ou un visiteur. */
  otherPage: async ({ browser }, use) => {
    const context = await browser.newContext()
    await blockExternal(context)
    await use(await context.newPage())
    await context.close()
  },
})

export const PASSWORD = 'Motdepasse-e2e-1'
/** Comptes du seed `demo` (base jetable) pour les rôles qu'un joueur ne peut pas se donner. */
export const STAFF = { email: 'staff@lucko.dev', password: 'Staff123!' }
export const ADMIN = { email: 'admin@lucko.dev', password: 'Admin123!' }
export const BAR = { slug: 'lieu-de-demo-bordeaux', name: 'Le Dé Fêlé' }

const unique = () => randomBytes(4).toString('hex')
export const newEmail = () => `e2e-${unique()}@example.com`

/** Appel de l'API avec la session de la page (mêmes cookies que le navigateur). */
export async function api<T>(
  page: Page,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  data?: object,
): Promise<T> {
  const res = await page.request.fetch(API_URL + path, {
    method,
    data,
    headers: { Origin: APP_URL },
  })
  if (!res.ok()) throw new Error(`${method} ${path} : ${res.status()} ${await res.text()}`)
  return (await res.json()) as T
}

/** Connecte la page sans passer par l'écran de connexion, testé à part (auth.spec.ts). */
export const signIn = (page: Page, account: { email: string; password: string }) =>
  api(page, 'POST', '/api/auth/sign-in/email', account)

/** Lien d'un e-mail reçu par Mailpit, reconnu à une partie de son adresse. */
export async function mailLink(page: Page, email: string, part: string) {
  let link = ''
  await expect
    .poll(
      async () => {
        const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`
        const { messages } = await (await page.request.get(search)).json()
        for (const { ID } of messages) {
          const { HTML } = await (
            await page.request.get(`${MAILPIT_URL}/api/v1/message/${ID}`)
          ).json()
          link ||=
            HTML.match(new RegExp(`href="([^"]*${part}[^"]*)"`))?.[1].replaceAll('&amp;', '&') ?? ''
        }
        return link
      },
      { timeout: 20_000 },
    )
    .not.toBe('')
  return link
}

/** Compte neuf, connecté dans la page. Un par test : aucun ne dépend de ce qu'un autre a laissé. */
export async function newPlayer(
  page: Page,
  { birthDate = '1995-06-15', onboarded = true, verified = true } = {},
) {
  const account = { email: newEmail(), password: PASSWORD, pseudo: `e2e_${unique()}` }
  await api(page, 'POST', '/api/auth/sign-up/email', {
    email: account.email,
    password: account.password,
    name: '',
    birthDate,
  })
  // Créer une room et écrire demandent une adresse confirmée (LKO-22)
  if (verified)
    await page.request.get(await mailLink(page, account.email, 'verify-email'), { maxRedirects: 0 })
  if (onboarded)
    await api(page, 'PATCH', '/me', {
      pseudo: account.pseudo,
      city: 'Bordeaux',
      latitude: 44.8378,
      longitude: -0.5792,
      searchRadiusKm: 10,
    })
  return account
}

/** Dans deux jours à 20 h (heure de Paris), ou le lendemain si le bar est fermé (lundi) ou ferme tôt (dimanche). */
export function openEvening() {
  const date = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  while ([0, 1].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() + 1)
  // 19 h UTC : 20 h l'hiver, 21 h l'été, le bar est ouvert de 17 h à 1 h
  date.setUTCHours(19, 0, 0, 0)
  return date
}

/** Room Magic créée par l'API au Dé Fêlé, pour les tests qui commencent après la création. */
export async function newRoom(page: Page) {
  const [games, venue] = await Promise.all([
    api<{ id: string; slug: string; formats: { id: string; slug: string }[] }[]>(
      page,
      'GET',
      '/games',
    ),
    api<{ id: string }>(page, 'GET', `/venues/${BAR.slug}`),
  ])
  const magic = games.find((g) => g.slug === 'magic')
  const { id } = await api<{ id: string }>(page, 'POST', '/rooms', {
    gameId: magic?.id,
    formatId: magic?.formats.find((f) => f.slug === 'commander')?.id,
    mode: 'CASUAL',
    venueId: venue.id,
    startsAt: openEvening().toISOString(),
    capacity: 4,
    autoAccept: true,
  })
  return id
}
