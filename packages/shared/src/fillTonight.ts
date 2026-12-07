// « Remplir ce soir » (LKO-93) et lieux suivis (LKO-63) : garde-fous communs à l'API et à l'app.

/** Alertes « Remplir ce soir » reçues au plus par joueur et par jour, tous lieux confondus. */
export const FILL_TONIGHT_MAX_PER_DAY = 2
/** Pas d'envoi si la soirée commence dans moins d'une heure : trop tard pour venir. */
export const FILL_TONIGHT_LEAD_MINUTES = 60
/** Mineurs : pas d'alerte envoyée après 20 h… */
export const FILL_TONIGHT_MINOR_LAST_SEND_MINUTE = 20 * 60
/** … ni pour une soirée qui finit après 22 h (ou sans heure de fin). */
export const FILL_TONIGHT_MINOR_LATEST_END_MINUTE = 22 * 60
export const FILL_TONIGHT_MESSAGE_MAX = 140
export const FILL_TONIGHT_PLACES_MAX = 60
/** Notifications « nouveaux événements » d'un lieu suivi reçues au plus par joueur et par jour. */
export const VENUE_EVENTS_MAX_PER_DAY = 3
/** Les publications d'un lieu dans ce délai partent en une seule notification. */
export const VENUE_EVENTS_GROUP_MINUTES = 60

/** Créneau de disponibilité du profil : jour × 3 + moment (0 = lundi matin … 20 = dimanche soir). */
export function availabilitySlot(weekday: number, minute: number) {
  const moment = minute < 12 * 60 ? 0 : minute < 18 * 60 ? 1 : 2
  return (weekday - 1) * 3 + moment
}

/** Le joueur est libre à ce créneau : il l'a coché, ou n'a rien déclaré. */
export const availableAt = (availability: number[], slot: number) =>
  availability.length === 0 || availability.includes(slot)

/**
 * Motif qui empêche d'envoyer l'alerte, ou null. `startMinute` / `nowMinute` : minutes depuis minuit
 * à l'heure du lieu, le même jour ; `alreadySent` : une alerte déjà partie ce soir pour ce lieu.
 */
export function fillTonightBlocker(input: {
  alreadySent: boolean
  nowMinute: number
  startMinute: number
}): string | null {
  if (input.alreadySent)
    return 'Une alerte est déjà partie ce soir : une seule par soir et par lieu.'
  if (input.startMinute - input.nowMinute < FILL_TONIGHT_LEAD_MINUTES)
    return 'La soirée doit commencer dans plus d’une heure, pour laisser aux joueurs le temps de venir.'
  return null
}
