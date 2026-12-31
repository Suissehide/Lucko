import { ADMIN, api, expect, newEmail, PASSWORD, signIn, test } from '../helpers'
import { MAILPIT_URL } from '../urls'

type Venue = { id: string; slug: string; name: string }

test('G-13, A-02 : un visiteur revendique un lieu, l’admin accepte, il en devient gérant', async ({
  page,
  otherPage: admin,
}, { project }) => {
  // Un lieu par projet : les deux tournent en même temps, et le Dé Fêlé a déjà son gérant
  await signIn(admin, ADMIN)
  const name = `Lieu à revendiquer ${project.name} ${Date.now()}`
  const venue = await api<Venue>(admin, 'POST', '/admin/venues', {
    name,
    type: 'GAME_BAR',
    address: '1 rue Sainte-Catherine',
    city: 'Bordeaux',
    latitude: 44.8412,
    longitude: -0.5741,
    phone: null,
    website: null,
    acceptsUnaccompaniedMinors: false,
    osmId: null,
    openingHours: [],
  })

  await page.goto(`/venues/${venue.slug}`)
  await page.getByRole('button', { name: 'Revendiquer la fiche' }).click()
  await expect(page).toHaveURL(/\/auth\?next=/)
  const email = newEmail()
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByRole('tab', { name: 'Créer un compte' }).click()
  await page.getByLabel('Jour').fill('14')
  await page.getByLabel('Mois').fill('07')
  await page.getByLabel('Année').fill('1988')
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByTestId('auth-email').fill(email)
  await page.getByTestId('auth-password').fill(PASSWORD)
  await page.getByTestId('auth-submit').click()
  await page.getByRole('button', { name: 'Continuer' }).click()

  await expect(page).toHaveURL(new RegExp(`/claim/${venue.id}`))
  // Le nom du lieu ne passe pas par l'URL de connexion : le formulaire le relit
  await expect(page.getByText(name).filter({ visible: true })).toBeVisible()
  await page.getByLabel('Qui es-tu dans ce lieu ?').fill('Gérant depuis 2021')
  await page.getByRole('button', { name: 'Envoyer la demande' }).click()
  await expect(page.getByText(/^Demande envoyée le/)).toBeVisible()

  await admin.goto('/admin/claims')
  const row = admin.getByText(new RegExp(`· ${name} \\(Bordeaux\\)`))
  await expect(row).toBeVisible()
  const claims = await api<{ id: string; venue: Venue }[]>(admin, 'GET', '/admin/venue-claims')
  const claim = claims.find((c) => c.venue.id === venue.id)
  await api(admin, 'POST', `/admin/venue-claims/${claim?.id}/decision`, { approve: true })

  await expect
    .poll(
      async () => {
        const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`
        const { messages } = await (await page.request.get(search)).json()
        return messages.map((m: { Subject: string }) => m.Subject)
      },
      { timeout: 20_000 },
    )
    .toContain(`Tu gères maintenant ${name} sur Lucko`)

  // Joueur gardé 30 s en cache : ici la réponse arrive en quelques secondes, pas en quelques heures
  await page.evaluate(() => localStorage.removeItem('lucko.queries'))
  await page.reload()
  await page.getByRole('button', { name: 'Ouvrir l’espace lieu' }).click()
  await expect(page.getByRole('button', { name: 'Nouvel événement' })).toBeVisible()
})
