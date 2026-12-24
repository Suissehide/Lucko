import { expect, newEmail, newPlayer, PASSWORD, test } from '../helpers'
import { MAILPIT_URL } from '../urls'

test('N-01, N-04, N-05 : créer un compte puis faire l’onboarding', async ({ page }) => {
  await page.goto('/auth')
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByRole('tab', { name: 'Créer un compte' }).click()
  await page.getByLabel('Jour').fill('14')
  await page.getByLabel('Mois').fill('07')
  await page.getByLabel('Année').fill('1998')
  await page.getByRole('button', { name: 'Continuer' }).click()

  await page.getByTestId('auth-email').fill(newEmail())
  await page.getByTestId('auth-password').fill(PASSWORD)
  await page.getByTestId('auth-submit').click()
  await expect(page.getByText('C’est parti')).toBeVisible()
  await page.getByRole('button', { name: 'Continuer' }).click()

  await expect(page.getByText('À quoi tu joues ?')).toBeVisible()
  await page.getByRole('checkbox', { name: /Magic/ }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByText('Tu joues où ?')).toBeVisible()
  await page.getByText('Passer', { exact: true }).click()
  await page.getByLabel(/pseudo/i).fill(`e2e_${Date.now().toString(36)}`)
  await page.getByRole('button', { name: /C’est parti|Terminer|Voir|Commencer/ }).click()
  await expect(page.getByText('Ce soir près de toi')).toBeVisible()
})

test('N-01 : inscription refusée avant 13 ans', async ({ page }) => {
  await page.goto('/auth')
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByRole('tab', { name: 'Créer un compte' }).click()
  await page.getByLabel('Jour').fill('01')
  await page.getByLabel('Mois').fill('01')
  await page.getByLabel('Année').fill(String(new Date().getFullYear() - 10))
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByText('Reviens à 13 ans')).toBeVisible()
})

test('J-01, V-08 : mauvais mot de passe, puis connexion et retour sur la page demandée', async ({
  page,
}) => {
  const { email } = await newPlayer(page)
  await page.context().clearCookies()
  await page.goto('/my-games')
  await expect(page).toHaveURL(/\/auth\?next=/)
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByTestId('auth-email').fill(email)
  await page.getByTestId('auth-password').fill('pas-le-bon-mot-de-passe')
  await page.getByTestId('auth-submit').click()
  await expect(page.getByText('E-mail ou mot de passe incorrect.')).toBeVisible()

  await page.getByTestId('auth-password').fill(PASSWORD)
  await page.getByTestId('auth-submit').click()
  await expect(page).toHaveURL('/my-games')
  await expect(page.getByText('Rien de prévu')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Rien de prévu')).toBeVisible()
})

test('N-03 : mot de passe oublié, jusqu’à la reconnexion', async ({ page }) => {
  const { email } = await newPlayer(page)
  await page.context().clearCookies()
  await page.goto('/auth')
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByTestId('auth-email').fill(email)
  await page.getByText('Mot de passe oublié ?').click()
  await page.getByRole('button', { name: 'Recevoir le lien' }).click()
  await expect(page.getByText(/Si un compte existe avec cette adresse/)).toBeVisible()

  let link = ''
  await expect
    .poll(
      async () => {
        const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`
        const { messages } = await (await page.request.get(search)).json()
        if (!messages[0]) return ''
        const url = `${MAILPIT_URL}/api/v1/message/${messages[0].ID}`
        const { HTML } = await (await page.request.get(url)).json()
        link = HTML.match(/href="([^"]*reset-password[^"]*)"/)?.[1].replaceAll('&amp;', '&') ?? ''
        return link
      },
      { timeout: 20_000 },
    )
    .not.toBe('')

  await page.goto(link)
  await page.getByLabel('Nouveau mot de passe').fill(`${PASSWORD}-bis`)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByRole('button', { name: 'Aller à la connexion' }).click()
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click()
  await page.getByTestId('auth-email').fill(email)
  await page.getByTestId('auth-password').fill(`${PASSWORD}-bis`)
  await page.getByTestId('auth-submit').click()
  await expect(page.getByText('Ce soir près de toi')).toBeVisible()
})

test('J-16 : se déconnecter', async ({ page, isMobile }) => {
  await newPlayer(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  // Confirmation sur téléphone seulement
  if (isMobile)
    await page.getByRole('alertdialog').getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page.getByRole('button', { name: 'Continuer avec un e-mail' })).toBeVisible()
  await page.goto('/my-games')
  await expect(page).toHaveURL(/\/auth\?next=/)
})
