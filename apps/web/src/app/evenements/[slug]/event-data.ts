import { calendarEnd, type EventDetail, eventSlug, idFromSlug } from '@lucko/shared'
import { getEvent } from '@/lib/public-api'
import { siteUrl } from '../../site'

/** Événement d'un slug, et son slug canonique (le titre ou la date ont pu changer). */
export async function eventFromSlug(slug: string) {
  const event = await getEvent(idFromSlug(slug))
  // Brouillon et masqué : 404 côté API ; le site ne montre que les publiés et les annulés
  if (!event || (event.status !== 'PUBLISHED' && event.status !== 'CANCELLED')) return null
  return { event, slug: eventSlug(event) }
}

export const eventUrl = (slug: string) => `${siteUrl}/evenements/${slug}`

/** Lieu affiché et exporté : celui de l'événement (toujours un lieu public, jamais un domicile). */
export const eventLocation = (event: EventDetail) => `${event.venue.name}, ${event.venue.address}`

export const eventTimes = (event: EventDetail) => {
  const startsAt = new Date(event.startsAt)
  const endsAt = event.endsAt ? new Date(event.endsAt) : null
  return { startsAt, endsAt, end: calendarEnd({ startsAt, endsAt }) }
}
