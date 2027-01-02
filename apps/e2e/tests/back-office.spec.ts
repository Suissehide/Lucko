import { ADMIN, api, BAR, expect, newPlayer, openEvening, STAFF, signIn, test } from '../helpers'

test('G-01, G-03 : le gérant publie un événement, visible par les joueurs', async ({
  page,
  otherPage: visitor,
}) => {
  await signIn(page, STAFF)
  const { id: venueId } = await api<{ id: string }>(page, 'GET', `/venues/${BAR.slug}`)
  await page.goto(`/venue-space/${venueId}`)
  await expect(page.getByText('Rooms des joueurs')).toBeVisible()

  const title = `Soirée e2e ${Date.now()}`
  await page.goto(`/manage/${venueId}`)
  await page.getByRole('button', { name: 'Nouvel événement' }).click()
  await page.getByLabel('Titre', { exact: true }).fill(title)
  await page.getByLabel('Date', { exact: true }).fill(openEvening().toISOString().slice(0, 10))
  await page.getByLabel('Début').fill('19:00')
  await page.getByRole('button', { name: 'Publier', exact: true }).click()
  await expect(page.getByText(title).first()).toBeVisible()

  await visitor.goto(`/venues/${BAR.slug}`)
  await visitor.getByRole('button', { name: /^Voir les \d+ événements/ }).click()
  await expect(visitor.getByRole('link', { name: title })).toBeVisible()
})

test('A-01 : le back-office s’ouvre pour un admin', async ({ page }) => {
  await signIn(page, ADMIN)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'À traiter' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Lieux à publier/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Journal de modération' })).toBeVisible()
})

test('A-01 : le back-office renvoie un joueur à l’accueil', async ({ page }) => {
  await newPlayer(page)
  await page.goto('/admin')
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Ce soir près de toi')).toBeVisible()
})

test('un admin retire une photo de profil déjà publiée', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop', 'la photo de Jade n’existe qu’une fois dans la base')
  await signIn(page, ADMIN)
  await page.goto('/admin/avatars')
  const photo = page.getByRole('link', { name: 'jade', exact: true })
  await expect(photo).toBeVisible()
  await page.goto('/admin/users/demo-jade')
  await page.getByText('Retirer la photo…').click()
  await page.getByLabel('Motif').fill('Hors charte')
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page.getByText('Retirer la photo…')).toBeHidden()
  await page.goto('/admin/avatars')
  await expect(page.getByRole('heading', { name: 'Photos publiées' })).toBeVisible()
  await expect(page.getByText('Le Dé Fêlé').first()).toBeVisible()
  await expect(photo).toBeHidden()
})
