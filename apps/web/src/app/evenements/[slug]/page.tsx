import { EVENT_TYPE_LABELS, type EventDetail, formatPrice, googleCalendarUrl } from '@lucko/shared'
import { CalendarPlus, MapPin } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { hours, longDay } from '@/lib/when'
import { Fact, PublicPage, publicStyles as s } from '../../public-page'
import { eventFromSlug, eventLocation, eventTimes, eventUrl } from './event-data'

type Props = { params: Promise<{ slug: string }> }

export const revalidate = 300

const DAY_MS = 86_400_000

/** Passé depuis plus de 30 jours : la page reste, sans indexation (LKO-64). */
const stale = (event: EventDetail, now = Date.now()) =>
  eventTimes(event).end.getTime() < now - 30 * DAY_MS

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await eventFromSlug((await params).slug)
  if (!found) return { title: 'Événement introuvable', robots: { index: false } }
  const { event, slug } = found
  const title = `${event.title} · ${event.venue.name}`
  const description = [
    `${longDay(event.startsAt)}, ${hours(event.startsAt, event.endsAt)} à ${event.venue.name}.`,
    event.games.length ? event.games.map((g) => g.name).join(', ') : null,
    event.description?.slice(0, 140),
  ]
    .filter(Boolean)
    .join(' ')
  return {
    title,
    description,
    alternates: { canonical: `/evenements/${slug}` },
    openGraph: { type: 'website', title, description, url: `/evenements/${slug}` },
    twitter: { card: 'summary_large_image', title, description },
    robots: stale(event) ? { index: false } : undefined,
  }
}

/** Données structurées schema.org/Event pour les résultats enrichis des moteurs (LKO-64). */
function jsonLd(event: EventDetail, url: string) {
  const { startsAt, end } = eventTimes(event)
  const full = event.capacity !== null && event.registeredCount >= event.capacity
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description ?? undefined,
    startDate: startsAt.toISOString(),
    endDate: end.toISOString(),
    eventStatus:
      event.status === 'CANCELLED'
        ? 'https://schema.org/EventCancelled'
        : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: event.venue.name, address: event.venue.address },
    organizer: { '@type': 'Organization', name: event.venue.name },
    url,
    offers: {
      '@type': 'Offer',
      price: ((event.priceCents ?? 0) / 100).toFixed(2),
      priceCurrency: 'EUR',
      availability: full ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url,
    },
  }
}

/** Page publique d'un événement ou d'un tournoi (LKO-64), sans compte. */
export default async function EventPage({ params }: Props) {
  const { slug: asked } = await params
  const found = await eventFromSlug(asked)
  if (!found) notFound()
  const { event, slug } = found
  if (asked !== slug) permanentRedirect(`/evenements/${slug}`)

  const url = eventUrl(slug)
  const { startsAt, end } = eventTimes(event)
  const past = end.getTime() < Date.now()
  const full = event.capacity !== null && event.registeredCount >= event.capacity
  const left = event.capacity === null ? null : Math.max(0, event.capacity - event.registeredCount)
  const price = formatPrice(event.priceCents)
  const games = event.games.map((g) => g.name).join(', ')

  return (
    <PublicPage
      back={{ href: `/lieux/${event.venue.slug}`, label: event.venue.name }}
      appPath={`/events/${event.id}`}
    >
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD, contenu échappé ci-dessous
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd(event, url)).replace(/</g, '\\u003c'),
        }}
      />
      <div className={s.head}>
        <span className="lk-label">
          {[EVENT_TYPE_LABELS[event.type], games].filter(Boolean).join(' · ')}
        </span>
        <h1 className="lk-display">{event.title}</h1>
        <div className={s.tags}>
          {event.venue.isPartner ? (
            <span className="lk-tag lk-tag--partner">Lieu partenaire</span>
          ) : null}
          {event.recurrenceLabel ? <span className="lk-tag">{event.recurrenceLabel}</span> : null}
        </div>
      </div>

      {event.status === 'CANCELLED' ? (
        <div className="lk-banner lk-banner--err">Cet événement est annulé.</div>
      ) : past ? (
        <div className="lk-banner lk-banner--info">Cet événement est passé.</div>
      ) : full ? (
        <div className="lk-banner lk-banner--info">
          Complet : la liste d’attente est ouverte dans l’app.
        </div>
      ) : null}

      <div className={s.facts}>
        <Fact label="Quand">
          {longDay(startsAt)} · {hours(event.startsAt, event.endsAt)}
        </Fact>
        <Fact label="Où">
          <a href={`/lieux/${event.venue.slug}`}>{event.venue.name}</a>
          <span className="lk-small"> · {event.venue.address}</span>
        </Fact>
        {left !== null ? (
          <Fact label="Places">{full ? 'Complet' : `${left} sur ${event.capacity}`}</Fact>
        ) : null}
        {price ? <Fact label="Prix">{price}</Fact> : null}
        {event.minAge ? <Fact label="Âge">{`Dès ${event.minAge} ans`}</Fact> : null}
      </div>

      {event.description ? <p className={s.text}>{event.description}</p> : null}

      {event.status !== 'CANCELLED' && !past ? (
        <div className={s.actions}>
          <a
            className="lk-btn lk-btn--event"
            href={`/evenements/${slug}/ics`}
            data-umami-event="ics"
          >
            <CalendarPlus size={18} aria-hidden />
            Ajouter au calendrier
          </a>
          <a
            className="lk-btn lk-btn--ghost"
            href={googleCalendarUrl({
              title: `${event.title} · ${event.venue.name}`,
              startsAt,
              endsAt: end,
              location: eventLocation(event),
              details: url,
            })}
            target="_blank"
            rel="noopener"
          >
            Google Agenda
          </a>
          <a
            className="lk-btn lk-btn--ghost"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventLocation(event))}`}
            target="_blank"
            rel="noopener"
          >
            <MapPin size={18} aria-hidden />
            Itinéraire
          </a>
        </div>
      ) : null}
    </PublicPage>
  )
}
