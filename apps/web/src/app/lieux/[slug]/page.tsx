import { eventSlug, formatPrice, VENUE_TYPE_LABELS } from '@lucko/shared'
import { MapPin } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getVenue } from '@/lib/public-api'
import { hours, longDay } from '@/lib/when'
import { Fact, PublicPage, publicStyles as s } from '../../public-page'

type Props = { params: Promise<{ slug: string }> }

export const revalidate = 300

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const venue = await getVenue((await params).slug)
  if (!venue) return { title: 'Lieu introuvable', robots: { index: false } }
  const title = `${venue.name} · ${VENUE_TYPE_LABELS[venue.type]} à ${venue.city}`
  const description =
    venue.description?.slice(0, 160) ??
    `Soirées jeux, tournois et joueurs à ${venue.name}, ${venue.city}.`
  return {
    title,
    description,
    alternates: { canonical: `/lieux/${venue.slug}` },
    openGraph: { type: 'website', title, description, url: `/lieux/${venue.slug}` },
  }
}

/** Page publique d'un lieu et de ses prochains événements (LKO-64, `/lieux/[slug]/evenements`). */
export default async function VenuePage({ params }: Props) {
  const venue = await getVenue((await params).slug)
  if (!venue) notFound()
  const now = Date.now()
  const upcoming = venue.events.filter((e) => new Date(e.startsAt).getTime() > now).slice(0, 20)
  const address = `${venue.address}, ${venue.city}`
  const fee = formatPrice(venue.playFeeCents)

  return (
    <PublicPage back={{ href: '/', label: 'Lucko' }} appPath={`/venues/${venue.slug}`}>
      <div className={s.head}>
        <span className="lk-label">
          {[VENUE_TYPE_LABELS[venue.type], venue.city, venue.quarter].filter(Boolean).join(' · ')}
        </span>
        <h1 className="lk-display">{venue.name}</h1>
        <div className={s.tags}>
          {venue.isPartner ? (
            <span className="lk-tag lk-tag--partner">Partenaire Lucko</span>
          ) : null}
        </div>
      </div>
      {venue.description ? <p className={s.text}>{venue.description}</p> : null}
      <div className={s.facts}>
        <Fact label="Adresse">{address}</Fact>
        {fee ? <Fact label="Droit de jeu">{fee}</Fact> : null}
        {venue.isPartner && venue.luckoPerk ? (
          <Fact label="Avantage Lucko">{venue.luckoPerk}</Fact>
        ) : null}
      </div>
      <div className={s.actions}>
        <a
          className="lk-btn lk-btn--ghost"
          href={`https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`}
          target="_blank"
          rel="noopener"
        >
          <MapPin size={18} aria-hidden />
          Itinéraire
        </a>
      </div>

      <h2 className="lk-h1">Prochains événements</h2>
      {upcoming.length ? (
        <ul className={`lk-card ${s.list}`}>
          {upcoming.map((e) => (
            <li key={e.id}>
              <a className={s.row} href={`/evenements/${eventSlug(e)}`}>
                <strong>{e.title}</strong>
                <span className="lk-small">
                  {longDay(e.startsAt)} · {hours(e.startsAt, null)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lk-small">Pas d’événement annoncé pour le moment.</p>
      )}
    </PublicPage>
  )
}
