import { expect, mailLink, newPlayer, newRoom, PASSWORD, test } from '../helpers'
import { API_URL, APP_URL } from '../urls'

const headers = { Origin: APP_URL }

test('LKO-22 : pas de room avant d’avoir confirmé son e-mail', async ({ page }) => {
  const { email } = await newPlayer(page, { verified: false })
  await expect(newRoom(page)).rejects.toThrow(/403 .*EMAIL_NOT_VERIFIED/)

  await page.goto('/rooms/new')
  await expect(page.getByText(new RegExp(`Confirme ton adresse ${email}`))).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled()

  await page.goto(await mailLink(page, email, 'verify-email'))
  await expect(page.getByText(/Adresse confirmée/)).toBeVisible()
  await newRoom(page)
})

test('LKO-22 : e-mail jetable refusé à l’inscription', async ({ page }) => {
  const res = await page.request.post(`${API_URL}/api/auth/sign-up/email`, {
    headers,
    data: { email: 'bot@yopmail.com', password: PASSWORD, name: '', birthDate: '1995-06-15' },
  })
  expect(res.status()).toBe(400)
  expect(await res.json()).toMatchObject({ code: 'DISPOSABLE_EMAIL' })
})

test('LKO-22 : limites de rooms et de messages d’un compte récent', async ({ page }) => {
  await newPlayer(page)
  const roomId = await newRoom(page)
  const send = (body: string) =>
    page.request.post(`${API_URL}/chats/room/${roomId}/messages`, { headers, data: { body } })
  expect((await send('Venez jouer')).status()).toBe(201)
  expect((await send('Venez jouer')).status()).toBe(201)

  // Le même texte une troisième fois : refusé, le motif s'affiche et le texte revient dans la saisie
  await page.goto(`/chat/room/${roomId}`)
  await page.getByRole('textbox').fill('Venez jouer')
  await page.getByRole('button', { name: 'Envoyer' }).click()
  await expect(page.getByText('Tu as déjà envoyé ce message plusieurs fois')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue('Venez jouer')

  await newRoom(page)
  await newRoom(page)
  await expect(newRoom(page)).rejects.toThrow(/429 .*3 rooms à venir/)
  await page.goto('/rooms/new')
  await expect(page.getByText(/Tu as déjà 3 rooms à venir/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled()
})
