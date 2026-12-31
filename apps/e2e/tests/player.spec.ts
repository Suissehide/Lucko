import { BAR, expect, newPlayer, newRoom, openEvening, test } from '../helpers'

test('J-03, J-04 : créer une room et la retrouver dans Mes parties', async ({ page }) => {
  await newPlayer(page)
  await page.goto(`/rooms/new?venue=${BAR.slug}`)
  await page.getByLabel('Chercher un jeu').fill('Magic')
  await page.getByRole('button', { name: /^Magic/ }).click()
  await page.getByRole('radio', { name: /^Amicale/ }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page
    .getByRole('button', { name: new RegExp(`^\\S+ ${openEvening().getUTCDate()}$`) })
    .click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Créer la room' }).click()
  await expect(page.getByText('Room créée')).toBeVisible()

  await page.getByRole('button', { name: 'Voir la room' }).click()
  await expect(page.getByText('Tu organises')).toBeVisible()
  await expect(page.getByText(BAR.name).first()).toBeVisible()
  await page.goto('/my-games')
  await expect(page.getByText(new RegExp(BAR.name)).first()).toBeVisible()
})

test('J-05, J-07 : rejoindre une room, écrire dans le chat, puis la quitter', async ({
  page,
  otherPage: host,
}) => {
  await newPlayer(host)
  const roomId = await newRoom(host)

  await newPlayer(page)
  await page.goto(`/rooms/${roomId}`)
  await page.getByRole('button', { name: 'Rejoindre la room' }).click()
  await expect(page.getByText('Tu joues')).toBeVisible()

  // Le message arrive en direct chez l'hôte, déjà sur le chat
  await host.goto(`/chat/room/${roomId}`)
  await expect(host.getByRole('textbox')).toBeVisible()
  await page.goto(`/chat/room/${roomId}`)
  await page.getByRole('textbox').fill('J’apporte mon deck Atraxa')
  await page.getByRole('button', { name: 'Envoyer' }).click()
  await expect(host.getByText('J’apporte mon deck Atraxa').first()).toBeVisible()

  await page.goto(`/rooms/${roomId}`)
  await page.getByRole('button', { name: 'Quitter la room' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /Quitter|Confirmer/ })
    .click()
  await expect(page.getByRole('button', { name: 'Rejoindre la room' })).toBeVisible()
})

test('V-06, J-06 : s’inscrire à une soirée, puis se désinscrire', async ({ page }) => {
  await page.goto('/events/demo-agenda-3')
  await expect(page.getByRole('button', { name: "Se connecter pour s'inscrire" })).toBeVisible()

  await newPlayer(page)
  await page.reload()
  await page.getByRole('button', { name: "S'inscrire" }).click()
  await expect(page.getByText('Inscrit', { exact: true })).toBeVisible()
  await page.goto('/my-games')
  await expect(page.getByText('Tournoi mensuel')).toBeVisible()

  await page.goto('/events/demo-agenda-3')
  await page.getByRole('button', { name: 'Se désinscrire' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirmer' }).click()
  await expect(page.getByRole('button', { name: "S'inscrire" })).toBeVisible()
})

test('M-02 : un mineur ne peut pas créer de room chez lui', async ({ page }) => {
  await newPlayer(page, { birthDate: `${new Date().getFullYear() - 16}-01-01` })
  await page.goto('/rooms/new')
  await page.getByLabel('Chercher un jeu').fill('Magic')
  await page.getByRole('button', { name: /^Magic/ }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('tab', { name: 'Chez moi' }).click()
  await expect(page.getByText(/réservées aux adultes/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled()
})
