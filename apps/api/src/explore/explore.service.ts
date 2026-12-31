import {
  accessibilityItemSchema,
  addDays,
  BOARD_GAME_CATEGORY_LABELS,
  type BoardGameCategory,
  type EventsQuery,
  type eventListItemSchema,
  type GeoQuery,
  HIDDEN_ON_MAP_VENUE_TYPES,
  localDateTime,
  type MapVenue,
  type MapVenuesQuery,
  openingStatus,
  openWithEvents,
  type roomListItemSchema,
  VENUE_AGENDA_MONTHS,
  type VenueListItem,
  type VenuesQuery,
  type venueDetailSchema,
} from '@lucko/shared'
import { Injectable, NotFoundException } from '@nestjs/common'
import type { z } from 'zod'
import { eventVisibleTo, roomVisibleTo, type Viewer } from '../common/minors.rules'
import { seriesView, withUtm } from '../events/events.rules'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { distanceMeters } from '../rooms/home.rules'
import { compareByDistance } from './explore.rules'

const DAY_MS = 24 * 60 * 60 * 1000

/** Colonne `@db.Date` (minuit UTC) ↔ date locale « 2026-11-01 ». */
const toLocalDate = (date: Date) => date.toISOString().slice(0, 10)
const fromLocalDate = (date: string) => new Date(`${date}T00:00:00Z`)

/** Soirées publiées qui peuvent être en cours à `at` (LKO-136, voir `openWithEvents`). */
export const liveEvents = (at: Date) =>
  ({
    where: { status: 'PUBLISHED', startsAt: { lte: at, gte: new Date(at.getTime() - DAY_MS) } },
    select: { startsAt: true, endsAt: true },
  }) satisfies Prisma.Venue$eventsArgs

/** Fermeture en dates locales, forme attendue par `openingStatus`. */
export const closureRange = <T extends { startsOn: Date; endsOn: Date }>(closure: T) => ({
  ...closure,
  startsOn: toLocalDate(closure.startsOn),
  endsOn: toLocalDate(closure.endsOn),
})

const roomInclude = {
  game: { select: { slug: true, name: true } },
  format: { select: { name: true } },
  // Demandes en cours aussi : elles donnent la participation du joueur connecté, jamais publiées
  participants: {
    where: { status: { in: ['ACCEPTED', 'PENDING', 'WAITLISTED'] } },
    orderBy: { createdAt: 'asc' },
    select: { userId: true, status: true, user: { select: { pseudo: true, gameProfiles: true } } },
  },
} satisfies Prisma.RoomInclude

/** Rooms d'un hôte qui n'a pas bloqué le joueur connecté et que celui-ci n'a pas bloqué (LKO-19). */
export const notBlockedWith = (viewerId?: string): Prisma.RoomWhereInput =>
  viewerId
    ? {
        host: {
          blocksGiven: { none: { blockedId: viewerId } },
          blocksReceived: { none: { blockerId: viewerId } },
        },
      }
    : {}

/** Inscription du joueur connecté à un événement (annulée = pas inscrit) ; sans joueur, aucune. */
const myRegistration = (viewer: Viewer) => ({
  registrations: {
    where: {
      userId: viewer?.id ?? '',
      status: { in: ['REGISTERED' as const, 'WAITLISTED' as const] },
    },
    select: { status: true },
  },
})

/** Statut lu par `myRegistration` : les inscriptions annulées sont déjà filtrées. */
const myStatus = (registrations: { status: string }[]) =>
  (registrations[0]?.status as 'REGISTERED' | 'WAITLISTED' | undefined) ?? null

/** Format TCG, ou catégorie d'une room jeux de société. */
export const formatLabel = (room: {
  format: { name: string } | null
  boardGameCategory: BoardGameCategory | null
}) =>
  room.format?.name ??
  (room.boardGameCategory ? BOARD_GAME_CATEGORY_LABELS[room.boardGameCategory].label : null)

/** Room publique : initiales des joueurs et fourchette de LK des parties classées. */
function roomItem(
  { format, participants, ...room }: Prisma.RoomGetPayload<{ include: typeof roomInclude }>,
  viewer: Viewer,
) {
  const accepted = participants.filter((p) => p.status === 'ACCEPTED')
  const ratings = accepted.flatMap(({ user }) =>
    user.gameProfiles.filter((p) => p.formatId === room.formatId).map((p) => p.rating),
  )
  return {
    ...room,
    format: formatLabel({ format, ...room }),
    players: accepted.map(({ user }) => ({ initial: user.pseudo?.slice(0, 1) ?? '?' })),
    // Statuts filtrés par `roomInclude`
    myStatus:
      (participants.find((p) => p.userId === viewer?.id)?.status as
        | 'ACCEPTED'
        | 'PENDING'
        | 'WAITLISTED'
        | undefined) ?? null,
    ratingRange:
      room.mode === 'RANKED' && ratings.length
        ? { min: Math.min(...ratings), max: Math.max(...ratings) }
        : null,
  }
}

// ponytail: plafond fixe ; requête par zone affichée (bbox) avec le regroupement des épingles (LKO-122)
/** Lieux renvoyés à la carte : le centre de Bordeaux en compte ≈ 570 à 10 km, le Grand Paris des milliers. */
const VENUES_MAX = 300
// ponytail: au-delà, regrouper côté serveur (tuiles vectorielles de lieux) plutôt que monter le plafond
const MAP_VENUES_MAX = 5000

@Injectable()
export class ExploreService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lieux publiés à moins de `radiusKm` du point, avec leur distance en mètres (PostGIS, index GiST).
   * `limit` : les partenaires puis les plus proches seulement (`LIMIT NULL` = tous) ; `hide` : types
   * écartés, sauf partenaires (carte et liste des lieux).
   */
  private async distances(
    { lat, lng, radiusKm }: GeoQuery,
    { limit = null, hide = [] }: { limit?: number | null; hide?: readonly string[] } = {},
  ) {
    const rows = await this.prisma.$queryRaw<{ id: string; distance: number }[]>`
      SELECT "id", ST_Distance("location", ST_MakePoint(${lng}::float8, ${lat}::float8)::geography) AS distance
      FROM "Venue"
      WHERE "status" = 'PUBLISHED' AND ST_DWithin("location", ST_MakePoint(${lng}::float8, ${lat}::float8)::geography, ${radiusKm * 1000}::float8)
        AND ("isPartner" OR NOT "type"::text = ANY(${hide}::text[]))
      ORDER BY "isPartner" DESC, distance
      LIMIT ${limit}::int`
    return new Map(rows.map((row) => [row.id, Math.round(Number(row.distance))]))
  }

  /**
   * Carte et liste des lieux : tri honnête (distance, partenaires en premier à distance égale), au plus
   * VENUES_MAX (une ville dense en compte des milliers dans le rayon), sans les bars sans jeux. Agenda et
   * rooms ne sont ni plafonnés ni filtrés.
   */
  async venues(query: VenuesQuery, viewer: Viewer): Promise<VenueListItem[]> {
    const distances = await this.distances(query, {
      limit: VENUES_MAX,
      hide: HIDDEN_ON_MAP_VENUE_TYPES,
    })
    const now = new Date()
    const at = query.at ?? now
    const yesterday = fromLocalDate(addDays(localDateTime(now).date, -1))
    const venues = await this.prisma.venue.findMany({
      where: { id: { in: [...distances.keys()] } },
      include: {
        openingHours: true,
        closures: { where: { endsOn: { gte: yesterday } } },
        events: {
          where: { startsAt: { gte: now }, status: 'PUBLISHED' },
          select: { minAge: true },
        },
      },
    })
    // Soirées en cours à `at` : elles ouvrent le lieu (LKO-136)
    const live = await this.prisma.event.findMany({
      where: { venueId: { in: venues.map((v) => v.id) }, ...liveEvents(at).where },
      select: { venueId: true, ...liveEvents(at).select },
    })
    return venues
      .map(({ openingHours, closures, events, ...venue }) => {
        const { openNow, closesAtMinute } = openingStatus(
          openingHours,
          closures.map(closureRange),
          at,
        )
        return {
          ...venue,
          distanceMeters: distances.get(venue.id) ?? 0,
          openNow: openWithEvents(
            openNow,
            live.filter((e) => e.venueId === venue.id),
            at,
          ),
          closesAtMinute,
          upcomingEventCount: events.filter((event) => eventVisibleTo(event, viewer, now)).length,
        }
      })
      .sort(compareByDistance)
  }

  /**
   * Épingles d'une zone de la carte (index GiST), partenaires puis du centre vers les bords, au plus
   * MAP_VENUES_MAX : la carte ne charge qu'à l'échelle d'une ville, le plafond protège d'une zone trop dense.
   */
  async mapVenues({ west, south, east, north, openNow }: MapVenuesQuery): Promise<MapVenue[]> {
    const rows = await this.prisma.$queryRaw<MapVenue[]>`
      SELECT "id", "slug", "name", "type", "latitude", "longitude", "isPartner"
      FROM "Venue"
      WHERE "status" = 'PUBLISHED'
        AND ("isPartner" OR NOT "type"::text = ANY(${HIDDEN_ON_MAP_VENUE_TYPES}::text[]))
        AND "location" && ST_MakeEnvelope(${west}::float8, ${south}::float8, ${east}::float8, ${north}::float8, 4326)::geography
      ORDER BY "isPartner" DESC,
        "location" <-> ST_MakePoint(${(west + east) / 2}::float8, ${(south + north) / 2}::float8)::geography
      LIMIT ${MAP_VENUES_MAX}::int`
    if (!openNow) return rows
    const now = new Date()
    const yesterday = fromLocalDate(addDays(localDateTime(now).date, -1))
    const open = await this.prisma.venue.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      select: {
        id: true,
        openingHours: true,
        closures: { where: { endsOn: { gte: yesterday } } },
        events: liveEvents(now),
      },
    })
    const ids = new Set(
      open
        .filter((v) =>
          openWithEvents(
            openingStatus(v.openingHours, v.closures.map(closureRange), now).openNow,
            v.events,
            now,
          ),
        )
        .map((v) => v.id),
    )
    return rows.filter((r) => ids.has(r.id))
  }

  /**
   * Fiche lieu : infos pratiques, photos, horaires et fermetures, jeux sur place, rooms ouvertes
   * et agenda du mois en cours aux VENUE_AGENDA_MONTHS suivants (vue liste et calendrier).
   */
  async venue(slug: string, viewer: Viewer): Promise<z.output<typeof venueDetailSchema>> {
    const now = new Date()
    const [year = 0, month = 1] = localDateTime(now).date.split('-').map(Number)
    const monthStart = new Date(Date.UTC(year, month - 1, 1))
    // Un jour de marge de chaque côté : l'app regroupe les événements par jour à l'heure de Paris
    const agendaFrom = new Date(monthStart.getTime() - DAY_MS)
    const agendaTo = new Date(Date.UTC(year, month - 1 + VENUE_AGENDA_MONTHS, 1) + DAY_MS)
    const venue = await this.prisma.venue.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: {
        openingHours: { orderBy: [{ weekday: 'asc' }, { opensAtMinute: 'asc' }] },
        closures: { where: { endsOn: { gte: monthStart } }, orderBy: { startsOn: 'asc' } },
        // Photos en attente de modération : pas encore publiques
        photos: {
          where: { status: 'APPROVED' },
          orderBy: { order: 'asc' },
          select: { url: true, caption: true },
        },
        games: { select: { slug: true, name: true, kind: true }, orderBy: { name: 'asc' } },
        events: {
          where: { startsAt: { gte: agendaFrom, lt: agendaTo }, status: 'PUBLISHED' },
          orderBy: { startsAt: 'asc' },
          include: {
            games: { select: { slug: true, name: true }, orderBy: { name: 'asc' } },
            series: { select: { rrule: true, startDate: true } },
            _count: { select: { registrations: { where: { status: 'REGISTERED' } } } },
            ...myRegistration(viewer),
          },
        },
        rooms: {
          where: { status: 'OPEN', startsAt: { gte: now }, ...notBlockedWith(viewer?.id) },
          orderBy: { startsAt: 'asc' },
          include: roomInclude,
        },
        _count: { select: { staff: { where: { role: 'MANAGER' } } } },
      },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    const closures = venue.closures.map(closureRange)
    const follow = viewer
      ? await this.prisma.venueFollow.findUnique({
          where: { userId_venueId: { userId: viewer.id, venueId: venue.id } },
          select: { venueId: true },
        })
      : null
    return {
      ...venue,
      following: follow !== null,
      managed: venue._count.staff > 0,
      ...openingStatus(venue.openingHours, closures, now),
      closures,
      accessibility: accessibilityItemSchema.array().parse(venue.accessibility),
      events: venue.events
        .filter((event) => eventVisibleTo(event, viewer, now))
        .map(({ _count, registrations, series, ...event }) => ({
          ...event,
          externalUrl: withUtm(event.externalUrl),
          recurrenceLabel: series ? (seriesView(series)?.label ?? null) : null,
          registeredCount: _count.registrations,
          myRegistration: myStatus(registrations),
        })),
      rooms: venue.rooms
        .filter((room) => roomVisibleTo({ ...room, venue }, viewer, now))
        .map((room) => roomItem(room, viewer)),
    }
  }

  async siteMap(now = new Date()) {
    const [events, venues] = await Promise.all([
      this.prisma.event.findMany({
        where: {
          status: 'PUBLISHED',
          venue: { status: 'PUBLISHED' },
          startsAt: {
            gte: new Date(now.getTime() - 30 * DAY_MS),
            lt: new Date(now.getTime() + 90 * DAY_MS),
          },
        },
        orderBy: { startsAt: 'asc' },
        select: { id: true, title: true, startsAt: true, updatedAt: true },
        take: 5000,
      }),
      this.prisma.venue.findMany({
        where: { status: 'PUBLISHED' },
        select: { slug: true, updatedAt: true },
        take: 5000,
      }),
    ])
    return { events, venues }
  }

  /** Agenda des prochains jours autour du point : trié par date, puis distance (même règle que les lieux). */
  async events(
    query: EventsQuery,
    viewer: Viewer,
  ): Promise<z.output<typeof eventListItemSchema>[]> {
    const distances = await this.distances(query)
    const now = new Date()
    const events = await this.prisma.event.findMany({
      where: {
        venueId: { in: [...distances.keys()] },
        startsAt: { gte: now, lt: new Date(now.getTime() + query.days * DAY_MS) },
        status: 'PUBLISHED',
      },
      include: {
        games: { select: { slug: true, name: true }, orderBy: { name: 'asc' } },
        venue: { select: { id: true, slug: true, name: true, isPartner: true } },
        _count: { select: { registrations: { where: { status: 'REGISTERED' } } } },
        ...myRegistration(viewer),
      },
    })
    return events
      .filter((event) => eventVisibleTo(event, viewer, now))
      .map(({ _count, venue, registrations, ...event }) => ({
        ...event,
        registeredCount: _count.registrations,
        myRegistration: myStatus(registrations),
        venue: { ...venue, distanceMeters: distances.get(venue.id) ?? 0 },
      }))
      .sort(
        (a, b) =>
          a.startsAt.getTime() - b.startsAt.getTime() || compareByDistance(a.venue, b.venue),
      )
  }

  /**
   * Rooms ouvertes autour du point : dans un lieu du rayon, ou à domicile avec la zone floue dans le rayon
   * (quartier et distance jusqu'au centre de la zone, jamais l'adresse).
   */
  async rooms(query: EventsQuery, viewer: Viewer): Promise<z.output<typeof roomListItemSchema>[]> {
    const distances = await this.distances(query)
    const now = new Date()
    const rooms = await this.prisma.room.findMany({
      where: {
        status: 'OPEN',
        OR: [{ venueId: { in: [...distances.keys()] } }, { atHome: true, fuzzyLat: { not: null } }],
        startsAt: { gte: now, lt: new Date(now.getTime() + query.days * DAY_MS) },
        ...notBlockedWith(viewer?.id),
      },
      include: {
        ...roomInclude,
        venue: {
          select: { id: true, name: true, isPartner: true, acceptsUnaccompaniedMinors: true },
        },
      },
    })
    // ponytail: distance des rooms à domicile calculée ici, une requête PostGIS si elles deviennent nombreuses
    const homeDistance = (room: { fuzzyLat: number | null; fuzzyLng: number | null }) =>
      Math.round(
        distanceMeters(query, { lat: room.fuzzyLat ?? query.lat, lng: room.fuzzyLng ?? query.lng }),
      )
    return rooms
      .filter((room) => roomVisibleTo(room, viewer, now))
      .flatMap(({ venue, ...room }): z.output<typeof roomListItemSchema>[] => {
        if (venue)
          return [
            {
              ...roomItem(room, viewer),
              venue: { ...venue, distanceMeters: distances.get(venue.id) ?? 0 },
              home: null,
            },
          ]
        const distance = homeDistance(room)
        return room.atHome && distance <= query.radiusKm * 1000
          ? [
              {
                ...roomItem(room, viewer),
                venue: null,
                home: { areaLabel: room.homeAreaLabel ?? 'À domicile', distanceMeters: distance },
              },
            ]
          : []
      })
      .sort(
        (a, b) =>
          a.startsAt.getTime() - b.startsAt.getTime() || compareByDistance(placeOf(a), placeOf(b)),
      )
  }
}

/** Lieu ou zone d'une room, pour le tri par distance (une room à domicile n'est jamais partenaire). */
const placeOf = (room: {
  venue: { isPartner: boolean; distanceMeters: number } | null
  home: { distanceMeters: number } | null
}) => room.venue ?? { isPartner: false, distanceMeters: room.home?.distanceMeters ?? 0 }
