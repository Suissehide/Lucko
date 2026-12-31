import { VERIFY_EMAIL_EXPIRES_HOURS } from '@lucko/shared'
import { mailHtml } from '../mail/mail.layout'

/** Durée de validité du lien de réinitialisation du mot de passe (LKO-138). */
export const RESET_PASSWORD_EXPIRES_SEC = 60 * 60

/** Lien pour choisir un nouveau mot de passe, demandé depuis l'écran de connexion (LKO-138). */
export function resetPasswordMail(link: string) {
  return {
    subject: 'Choisis un nouveau mot de passe Lucko',
    html: mailHtml({
      preheader: 'Le lien est valable une heure.',
      tone: 'warning',
      verdict: 'Mot de passe',
      headline: 'Mot de passe oublié ?',
      greeting: 'Bonjour,',
      paragraphs: [
        'Tu as demandé à changer le mot de passe de ton compte Lucko. Le lien ci-dessous est valable une heure.',
        'Une fois le nouveau mot de passe choisi, tes autres appareils sont déconnectés.',
      ],
      action: { label: 'Choisir un nouveau mot de passe', href: link },
      closing:
        'Ce n’est pas toi ? Ignore cet e-mail : ton mot de passe ne change pas tant que le lien n’est pas utilisé.',
    }),
  }
}

/** Lien de confirmation de l'adresse, envoyé à l'inscription et sur demande (LKO-22). */
export function verifyEmailMail(link: string) {
  return {
    subject: 'Confirme ton adresse e-mail Lucko',
    html: mailHtml({
      preheader: `Le lien est valable ${VERIFY_EMAIL_EXPIRES_HOURS} heures.`,
      tone: 'warning',
      verdict: 'Ton compte',
      headline: 'Confirme ton adresse',
      greeting: 'Bonjour,',
      paragraphs: [
        `Un clic suffit pour confirmer que cette adresse est bien la tienne. Le lien est valable ${VERIFY_EMAIL_EXPIRES_HOURS} heures.`,
        'Tu pourras ensuite créer des rooms et écrire dans les chats.',
      ],
      action: { label: 'Confirmer mon adresse', href: link },
      closing: 'Tu n’as pas créé de compte Lucko ? Ignore cet e-mail.',
    }),
  }
}
