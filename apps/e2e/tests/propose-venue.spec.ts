import { ADMIN, api, expect, newPlayer, signIn, test } from '../helpers'
import { API_URL, MAILPIT_URL } from '../urls'

type Venue = { id: string; slug: string; name: string }

test('un gérant propose son lieu absent de Lucko, visible une fois publié par l’admin', async ({
  page,
  otherPage: admin,
}, { project }) => {
  const phone = project.name === 'telephone'
  // Un nom par projet : les deux tournent en même temps, à la même adresse
  const name = `Lieu absent ${project.name} ${Date.now()}`
  await newPlayer(page)
  // L'IGN n'est pas appelé (helpers.ts) : une réponse de sa recherche d'adresse
  await page.route('https://data.geopf.fr/geocodage/search?*', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        features: [
          {
            geometry: { coordinates: [-0.5702, 44.8317] },
            properties: {
              label: '21 Cours de la Somme 33800 Bordeaux',
              name: '21 Cours de la Somme',
              city: 'Bordeaux',
              postcode: '33800',
            },
          },
        ],
      },
    }),
  )

  const propose = async () => {
    await page.goto('/venues')
    if (phone) await page.getByRole('button', { name: 'Liste' }).click()
    await page.getByLabel('Rechercher un lieu').fill(name)
    await page.getByRole('button', { name: 'Proposer ce lieu' }).click()
    await expect(page.getByLabel('Nom du lieu')).toHaveValue(name)
    await page.getByLabel('Adresse').fill('21 cours de la somme')
    await page.getByText('21 Cours de la Somme', { exact: true }).click()
    await expect(page.getByText('21 Cours de la Somme 33800 Bordeaux')).toBeVisible()
    await page.getByText('Je gère ce lieu').click()
    await page.getByLabel('Qui es-tu dans ce lieu ?').fill('Gérant depuis 2021')
    await page.getByRole('button', { name: 'Envoyer la proposition' }).click()
  }

  await propose()
  await expect(page.getByText(`Proposition envoyée pour ${name}.`)).toBeVisible()
  await page.getByRole('button', { name: 'Suivre ma demande' }).click()
  await expect(page.getByText(/^Demande envoyée le/)).toBeVisible()

  await expect
    .poll(
      async () => {
        const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${ADMIN.email} subject:"${name}"`)}`
        const { messages } = await (await page.request.get(search)).json()
        return messages.map((m: { Subject: string }) => m.Subject)
      },
      { timeout: 20_000 },
    )
    .toContain(`Nouveau lieu proposé : ${name} (Bordeaux)`)

  // Déjà proposé : refusé, sans deuxième fiche
  await propose()
  await expect(page.getByText(/^Ce lieu a déjà été proposé/)).toBeVisible()

  await signIn(admin, ADMIN)
  const found = await api<Venue[]>(admin, 'GET', `/admin/venues?q=${encodeURIComponent(name)}`)
  expect(found).toHaveLength(1)
  const [venue] = found as [Venue]
  const isPublic = async () => (await page.request.get(`${API_URL}/venues/${venue.slug}`)).status()
  expect(await isPublic()).toBe(404)

  await admin.goto(`/admin/venues/${venue.id}`)
  await admin.getByRole('button', { name: 'Publier' }).click()
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Publier' }).click()
  await expect.poll(isPublic).toBe(200)
  await page.goto(`/venues/${venue.slug}`)
  await expect(page.getByText(name).filter({ visible: true }).first()).toBeVisible()
})
