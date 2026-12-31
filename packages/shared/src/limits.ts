/** Limites anti-abus (LKO-22), appliquées par l'API et affichées par l'app. */
export type AccountLimits = {
  /** Rooms à venir organisées en même temps. */
  openRooms: number
  roomsPerDay: number
  /** Demandes de participation à des rooms. */
  joinsPerDay: number
  messagesPerMinute: number
}

export const ACCOUNT_LIMITS: AccountLimits = {
  openRooms: 5,
  roomsPerDay: 10,
  joinsPerDay: 30,
  messagesPerMinute: 20,
}

/** Compte créé il y a moins de 48 h. */
export const RECENT_ACCOUNT_LIMITS: AccountLimits = {
  openRooms: 3,
  roomsPerDay: 5,
  joinsPerDay: 10,
  messagesPerMinute: 10,
}
export const RECENT_ACCOUNT_HOURS = 48

export const accountLimits = (createdAt: Date, now = new Date()): AccountLimits =>
  now.getTime() - createdAt.getTime() < RECENT_ACCOUNT_HOURS * 60 * 60 * 1000
    ? RECENT_ACCOUNT_LIMITS
    : ACCOUNT_LIMITS

/** Requêtes par minute sur une même route, par joueur (ou par IP sans compte). */
export const API_REQUESTS_PER_MINUTE = 300

/** Lien de confirmation de l'e-mail : durée de validité et renvois. */
export const VERIFY_EMAIL_EXPIRES_HOURS = 24
export const VERIFY_EMAIL_RESENDS_PER_HOUR = 3

/** Codes d'erreur lus par l'app. */
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED'
export const DISPOSABLE_EMAIL = 'DISPOSABLE_EMAIL'

// ponytail: les services les plus courants, tenus à la main ; passer à une liste publique si d'autres reviennent dans les inscriptions
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  '33mail.com',
  'burnermail.io',
  'byom.de',
  'discard.email',
  'dispostable.com',
  'dropmail.me',
  'emailondeck.com',
  'fakeinbox.com',
  'fakemail.net',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'inboxkitten.com',
  'jetable.com',
  'jetable.org',
  'mail-temp.com',
  'mail-temporaire.com',
  'mail-temporaire.fr',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailnesia.com',
  'mailsac.com',
  'minuteinbox.com',
  'mintemail.com',
  'moakt.com',
  'mohmal.com',
  'mytemp.email',
  'sharklasers.com',
  'spam4.me',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.net',
  'tempmailo.com',
  'tempr.email',
  'throwawaymail.com',
  'trash-mail.com',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'trbvm.com',
  'wegwerfmail.de',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
])

/** Adresse d'un service d'e-mails jetables, sous-domaines compris (`x@foo.mailinator.com`). */
export function isDisposableEmail(email: string) {
  const labels = email.trim().toLowerCase().split('@').pop()?.split('.') ?? []
  return labels.some((_, i) => DISPOSABLE_EMAIL_DOMAINS.has(labels.slice(i).join('.')))
}
