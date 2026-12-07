import { VENUE_EVENTS_GROUP_MINUTES, VENUE_TIME_ZONE } from '@lucko/shared'
import { eventVisibleTo, type Viewer } from '../common/minors.rules'

/** « ven. 11 déc., 20:30 » à l'heure du lieu. */
export const eventWhen = (date: Date) =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: VENUE_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)

type Announced = {
  id: string
  title: string
  startsAt: Date
  seriesId: string | null
  minAge: number | null
}

/** Une seule date par série (la première) : une série se présente une fois, pas à chaque occurrence. */
export function firstOfEachSeries<E extends Announced>(events: E[]) {
  const sorted = [...events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  const seen = new Set<string>()
  return sorted.filter((e) => {
    if (e.seriesId === null) return true
    if (seen.has(e.seriesId)) return false
    seen.add(e.seriesId)
    return true
  })
}

/**
 * Délai avant la prochaine annonce d'un lieu : ses publications d'une même heure partent ensemble.
 * 0 = annoncer maintenant.
 */
export function announceDelayMs(lastAnnouncedAt: Date | null, now = new Date()) {
  if (!lastAnnouncedAt) return 0
  const next = lastAnnouncedAt.getTime() + VENUE_EVENTS_GROUP_MINUTES * 60_000
  return Math.max(0, next - now.getTime())
}

/** Dates que l'abonné peut voir (âge minimum) ; un mineur n'apprend pas l'existence d'une soirée 18+. */
export const visibleEventsFor = <E extends Announced>(
  events: E[],
  viewer: NonNullable<Viewer>,
  now = new Date(),
) => events.filter((e) => eventVisibleTo(e, viewer, now))

/** Notification d'un lieu suivi : une date ouvre sa fiche, plusieurs ouvrent la fiche du lieu. */
export function announcement(venue: { name: string; slug: string }, events: Announced[]) {
  const [first] = events
  if (!first) return null
  if (events.length === 1)
    return {
      title: `${venue.name} : nouvel événement`,
      body: `${first.title} · ${eventWhen(first.startsAt)}`,
      url: `/events/${first.id}`,
    }
  return {
    title: `${venue.name} : ${events.length} nouveaux événements`,
    body: events
      .slice(0, 3)
      .map((e) => `${e.title} (${eventWhen(e.startsAt)})`)
      .join(', '),
    url: `/venues/${venue.slug}`,
  }
}
