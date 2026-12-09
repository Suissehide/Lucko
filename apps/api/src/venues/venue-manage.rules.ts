import { addDays, fromLocalDateTime, VENUE_PHOTOS_MAX } from '@lucko/shared'

type Range = { weekday: number; opensAtMinute: number; closesAtMinute: number }

const DAY = 24 * 60
/** Une soirée court jusqu'à 6 h le lendemain, comme les venues (`businessDate`). */
const EVENING_ENDS_AT = 6 * 60

/**
 * Horaires de la semaine (LKO-176) : 3 plages par jour au plus, sans chevauchement. Une plage dont la
 * fermeture précède l'ouverture finit le lendemain (17 h → 1 h). Message d'erreur, null si valides.
 */
export function hoursError(hours: Range[]) {
  const label = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
  for (let weekday = 1; weekday <= 7; weekday++) {
    const day = hours
      .filter((h) => h.weekday === weekday)
      .map((h) => ({
        start: h.opensAtMinute,
        end: h.closesAtMinute <= h.opensAtMinute ? h.closesAtMinute + DAY : h.closesAtMinute,
      }))
      .sort((a, b) => a.start - b.start)
    if (day.length > 3) return `3 plages au plus le ${label[weekday - 1]}`
    if (day.some((range, i) => i > 0 && range.start < (day[i - 1]?.end ?? 0)))
      return `Deux plages se chevauchent le ${label[weekday - 1]}`
  }
  return null
}

/** Encore de la place pour une photo ? Message d'erreur sinon (LKO-177). */
export const photoLimitError = (count: number) =>
  count >= VENUE_PHOTOS_MAX ? `${VENUE_PHOTOS_MAX} photos au plus : retire-en une d'abord` : null

/** Le nouvel ordre doit reprendre exactement les photos du lieu, chacune une fois. */
export const sameIds = (current: string[], wanted: string[]) =>
  current.length === wanted.length &&
  new Set(wanted).size === wanted.length &&
  wanted.every((id) => current.includes(id))

/** Soirée du `date` local : de 6 h ce jour-là à 6 h le lendemain, heure du lieu. */
export const eveningWindow = (date: string) => ({
  from: fromLocalDateTime(date, EVENING_ENDS_AT),
  to: fromLocalDateTime(addDays(date, 1), EVENING_ENDS_AT),
})

/** Joueurs attendus : une personne inscrite à un événement et dans une room ne compte qu'une fois. */
export const distinctPlayers = (...groups: string[][]) => new Set(groups.flat()).size
