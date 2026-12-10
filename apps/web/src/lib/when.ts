import { formatTime, VENUE_TIME_ZONE } from '@lucko/shared'

/** « Vendredi 11 décembre » à l'heure du lieu. */
export const longDay = (date: Date | string) => {
  const text = new Intl.DateTimeFormat('fr-FR', {
    timeZone: VENUE_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(date))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** « 20 h 30 – 23 h » ou « 20 h 30 ». */
export const hours = (startsAt: Date | string, endsAt: Date | string | null) =>
  endsAt ? `${formatTime(startsAt)} – ${formatTime(endsAt)}` : formatTime(startsAt)
