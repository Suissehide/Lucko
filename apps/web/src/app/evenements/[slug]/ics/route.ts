import { icsEvent } from '@lucko/shared'
import { eventFromSlug, eventLocation, eventTimes, eventUrl } from '../event-data'

export const revalidate = 300

/** « Ajouter au calendrier » : fichier iCalendar de l'événement (LKO-64). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const found = await eventFromSlug((await params).slug)
  if (!found) return new Response('Événement introuvable', { status: 404 })
  const { event, slug } = found
  const { startsAt, endsAt } = eventTimes(event)
  const body = icsEvent({
    uid: `event-${event.id}`,
    title: `${event.title} · ${event.venue.name}`,
    startsAt,
    endsAt,
    location: eventLocation(event),
    url: eventUrl(slug),
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}.ics"`,
    },
  })
}
