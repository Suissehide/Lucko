import { BAR, expect, newEmail, test } from '../helpers'
import { SITE_URL } from '../urls'

test.use({ baseURL: SITE_URL })

test('V-09 : s’inscrire à la liste d’attente', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(newEmail())
  await page.getByLabel(/Ta ville/).fill('Lyon')
  await page.getByRole('button', { name: 'Rejoindre la liste' }).click()
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible()
  await page.getByLabel('J’ai 15 ans ou plus').check()
  await page.getByRole('button', { name: 'Rejoindre la liste' }).click()
  await expect(page.getByText(/C’est noté/)).toBeVisible()
})

test('V-09, V-10 : un lien court ouvre la fiche du lieu, puis un événement', async ({ page }) => {
  await page.goto(`/v/${BAR.slug}`)
  await expect(page).toHaveURL(`/lieux/${BAR.slug}`)
  await expect(page.getByRole('heading', { level: 1, name: BAR.name })).toBeVisible()
  await page.locator('a[href^="/evenements/"]').first().click()
  await expect(page).toHaveURL(/\/evenements\//)
  await expect(page.getByRole('link', { name: BAR.name }).first()).toBeVisible()
})

for (const path of ['/about', '/help', '/legal-notice', '/privacy', '/terms'])
  test(`V-09 : ${path} s’affiche`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })
