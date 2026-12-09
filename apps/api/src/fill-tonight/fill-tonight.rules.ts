import {
  availabilitySlot,
  availableAt,
  FILL_TONIGHT_MAX_PER_DAY,
  FILL_TONIGHT_MINOR_LAST_SEND_MINUTE,
  FILL_TONIGHT_MINOR_LATEST_END_MINUTE,
  localDateTime,
  type NotificationTopic,
} from '@lucko/shared'
import { isMinor, venueRefuses } from '../common/minors.rules'
import { withinRadius } from '../play-intents/play-intents.rules'

type Place = { latitude: number | null; longitude: number | null }

export type FillCandidate = Place & {
  id: string
  birthDate: Date | null
  parentId: string | null
  searchRadiusKm: number
  availability: number[]
  notificationsOff: NotificationTopic[]
  playedGameIds: string[]
  /** Abonné du lieu (null = pas abonné) */
  follow: { notifyPush: boolean } | null
  /** Alertes « Remplir ce soir » déjà reçues aujourd'hui, tous lieux confondus */
  alertsToday: number
}

export type FillSlot = {
  venue: Place & { acceptsUnaccompaniedMinors: boolean }
  gameIds: string[]
  startsAt: Date
  endsAt: Date | null
}

/** Minute de fin à l'heure du lieu, ou null si la soirée finit le lendemain ou n'a pas de fin. */
function endMinuteSameDay(slot: FillSlot) {
  if (!slot.endsAt) return null
  const start = localDateTime(slot.startsAt)
  const end = localDateTime(slot.endsAt)
  return end.date === start.date ? end.minute : null
}

/**
 * Mineur qu'on ne prévient pas : après 20 h, pour une soirée qui finit après 22 h (ou sans fin), ou
 * dans un lieu qui n'accueille pas les moins de 16 ans seuls.
 */
export function minorExcluded(user: FillCandidate, slot: FillSlot, now = new Date()) {
  if (!isMinor(user, now)) return false
  if (localDateTime(now).minute >= FILL_TONIGHT_MINOR_LAST_SEND_MINUTE) return true
  const end = endMinuteSameDay(slot)
  if (end === null || end > FILL_TONIGHT_MINOR_LATEST_END_MINUTE) return true
  return venueRefuses(slot.venue, user, now)
}

/** Joueur proche et compatible : dans son rayon, un jeu en commun (si ciblé), libre ce soir. */
export function nearbyMatch(user: FillCandidate, slot: FillSlot) {
  const { weekday, minute } = localDateTime(slot.startsAt)
  return (
    withinRadius(user, slot.venue) &&
    (slot.gameIds.length === 0 || slot.gameIds.some((id) => user.playedGameIds.includes(id))) &&
    availableAt(user.availability, availabilitySlot(weekday, minute))
  )
}

/**
 * Destinataires d'une alerte « Remplir ce soir » (LKO-93) : les abonnés qui gardent les alertes du lieu,
 * puis les joueurs proches compatibles, sans doublon. Garde-fous : sujet VENUES coupé, plafond de
 * FILL_TONIGHT_MAX_PER_DAY alertes par jour, règles mineurs.
 */
export function fillTonightAudience(candidates: FillCandidate[], slot: FillSlot, now = new Date()) {
  const followers: string[] = []
  const nearby: string[] = []
  const seen = new Set<string>()
  for (const user of candidates) {
    if (seen.has(user.id)) continue
    seen.add(user.id)
    if (user.notificationsOff.includes('VENUES')) continue
    if (user.alertsToday >= FILL_TONIGHT_MAX_PER_DAY) continue
    if (minorExcluded(user, slot, now)) continue
    if (user.follow) {
      if (user.follow.notifyPush) followers.push(user.id)
      continue
    }
    if (nearbyMatch(user, slot)) nearby.push(user.id)
  }
  return { followers, nearby }
}

/** Titre de la soirée créée : les jeux ciblés, ou « Soirée jeux ». */
export const fillTonightTitle = (games: { name: string }[]) =>
  games.length ? `Ce soir : ${games.map((g) => g.name).join(', ')}` : 'Ce soir : soirée jeux'

/** Description de la soirée : le message du lieu et l'avantage du soir. */
export const fillTonightDescription = (message: string, perk: string | null) =>
  perk ? `${message}\n\nAvantage ce soir : ${perk}` : message
