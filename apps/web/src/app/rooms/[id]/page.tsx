import type { RoomDetail } from '@lucko/shared'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getRoom } from '@/lib/public-api'
import { hours, longDay } from '@/lib/when'
import { Fact, PublicPage, publicStyles as s } from '../../public-page'

type Props = { params: Promise<{ id: string }> }

export const revalidate = 300

/** Où : le lieu, ou seulement le quartier d'une room à domicile (jamais l'adresse, LKO-71). */
const where = (room: RoomDetail) =>
  room.venue ? room.venue.name : room.home ? `Chez un joueur · ${room.home.areaLabel}` : 'À définir'

const title = (room: RoomDetail) =>
  `${room.game.name}${room.format ? ` · ${room.format}` : ''} · ${room.mode === 'RANKED' ? 'partie classée' : 'partie détente'}`

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = await getRoom((await params).id)
  if (!room) return { title: 'Room introuvable', robots: { index: false } }
  const t = title(room)
  const description = `${longDay(room.startsAt)}, ${hours(room.startsAt, null)} · ${where(room)}. Il manque des joueurs : rejoins la room sur Lucko.`
  return {
    title: t,
    description,
    alternates: { canonical: `/rooms/${room.id}` },
    openGraph: { type: 'website', title: t, description, url: `/rooms/${room.id}` },
    // Room à domicile : partageable, mais pas indexée
    robots: room.home || room.status !== 'OPEN' ? { index: false } : undefined,
  }
}

/** Page publique d'une room (LKO-64) : jeu, date, lieu ou quartier, places ; aucun pseudo. */
export default async function RoomPage({ params }: Props) {
  const room = await getRoom((await params).id)
  if (!room) notFound()
  const left = Math.max(0, room.capacity - room.players.length)
  const open = room.status === 'OPEN' && new Date(room.startsAt).getTime() > Date.now()

  return (
    <PublicPage
      back={
        room.venue
          ? { href: `/lieux/${room.venue.slug}`, label: room.venue.name }
          : { href: '/', label: 'Lucko' }
      }
      appPath={`/rooms/${room.id}`}
    >
      <div className={s.head}>
        <span className="lk-label">Room · {room.mode === 'RANKED' ? 'Classée' : 'Détente'}</span>
        <h1 className="lk-display">{title(room)}</h1>
        <div className={s.tags}>
          {room.minorsAllowed ? null : <span className="lk-tag">18 ans et plus</span>}
        </div>
      </div>
      {open ? null : (
        <div className="lk-banner lk-banner--info">Cette room n’accepte plus de joueurs.</div>
      )}
      <div className={s.facts}>
        <Fact label="Quand">
          {longDay(room.startsAt)} · {hours(room.startsAt, null)}
        </Fact>
        <Fact label="Où">
          {room.venue ? <a href={`/lieux/${room.venue.slug}`}>{room.venue.name}</a> : where(room)}
        </Fact>
        <Fact label="Places">{left ? `${left} sur ${room.capacity}` : 'Complet'}</Fact>
      </div>
      {room.description ? <p className={s.text}>{room.description}</p> : null}
    </PublicPage>
  )
}
