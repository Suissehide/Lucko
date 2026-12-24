import { BAR, expect, test } from '../helpers'

// Identifiants (V-01…) : docs/parcours-utilisateur.md

test('V-01 : accueil sans demande de connexion', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Ce soir près de toi')).toBeVisible()
  await expect(page.getByText('Soirées ce soir')).toBeVisible()
  await expect(page.getByText('Lieux ouverts')).toBeVisible()
  await expect(page).toHaveURL('/')
})

test('V-03 : fiche lieu', async ({ page }) => {
  await page.goto(`/venues/${BAR.slug}`)
  await expect(page.getByText(BAR.name).filter({ visible: true }).first()).toBeVisible()
  await expect(page.getByText(/1 place de la Bourse/).first()).toBeVisible()
  await page.getByRole('button', { name: /^Voir les \d+ événements/ }).click()
  await expect(page.getByRole('link', { name: 'Soirée jeux coopératifs' })).toBeVisible()
})

test("V-05 : l'agenda garde le filtre dans l'URL et l'applique", async ({ page }) => {
  await page.goto('/agenda?range=week')
  await expect(page.getByRole('link', { name: 'Tournoi Lorcana Core' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Soirée Flesh and Blood' }).first()).toBeVisible()
  await page.goto('/agenda?range=week&game=lorcana')
  await expect(page.getByRole('link', { name: 'Tournoi Lorcana Core' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Soirée Flesh and Blood' })).toHaveCount(0)
})

test('V-07 : un onglet protégé demande la connexion, la croix revient en arrière', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByLabel('Mes parties', { exact: true }).click()
  await expect(page).toHaveURL(/\/auth\?next=/)
  await expect(page.getByText(/juste après/)).toBeVisible()
  await page.getByLabel('Fermer et revenir à la page précédente').click()
  await expect(page).toHaveURL('/')
})
