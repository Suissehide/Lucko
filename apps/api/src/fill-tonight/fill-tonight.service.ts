import {
  fillTonightBlocker,
  type fillTonightInputSchema,
  localDateTime,
  type NotificationTopic,
} from '@lucko/shared'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { z } from 'zod'
import {
  durationOf,
  fromLocalDate,
  minuteOf,
  occurrenceTimes,
  toLocalDate,
} from '../events/events.rules'
import { Prisma, type User } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { PushService } from '../push/push.service'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import { eventWhen } from '../venue-follows/venue-follows.rules'
import { startOfLocalDay } from '../venue-follows/venue-follows.service'
import {
  type FillCandidate,
  type FillSlot,
  fillTonightAudience,
  fillTonightDescription,
  fillTonightTitle,
} from './fill-tonight.rules'

type Input = z.output<typeof fillTonightInputSchema>

/** Rayon de recherche maximal d'un joueur (km) : borne la requête des joueurs proches. */
const MAX_RADIUS_KM = 50
const KM_PER_DEGREE = 111

const campaignInclude = {
  event: {
    select: {
      startsAt: true,
      endsAt: true,
      capacity: true,
      games: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
      registrations: { where: { status: 'REGISTERED' }, select: { checkedInAt: true } },
    },
  },
  _count: { select: { alerts: true } },
} satisfies Prisma.FillTonightCampaignInclude

type CampaignRow = Prisma.FillTonightCampaignGetPayload<{ include: typeof campaignInclude }>

const campaignView = (c: CampaignRow) => ({
  id: c.id,
  eventId: c.eventId,
  date: toLocalDate(c.localDate),
  startsAt: c.event.startsAt,
  endsAt: c.event.endsAt,
  games: c.event.games,
  places: c.event.capacity ?? 0,
  message: c.message,
  perk: c.perk,
  recipients: c._count.alerts,
  registered: c.event.registrations.length,
  checkedIn: c.event.registrations.filter((r) => r.checkedInAt !== null).length,
  createdAt: c.createdAt,
})

/**
 * « Remplir ce soir » (LKO-93) : le gérant d'un lieu partenaire ouvre une soirée pour ce soir et prévient
 * ses abonnés et les joueurs proches compatibles. Une alerte par lieu et par soir.
 */
@Injectable()
export class FillTonightService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async view(venueId: string, now = new Date()) {
    const venue = await this.partnerVenue(venueId)
    const date = localDateTime(now).date
    const [campaigns, followers] = await Promise.all([
      this.prisma.fillTonightCampaign.findMany({
        where: { venueId },
        orderBy: { localDate: 'desc' },
        take: 11,
        include: campaignInclude,
      }),
      this.prisma.venueFollow.count({ where: { venueId } }),
    ])
    const tonight = campaigns.find((c) => toLocalDate(c.localDate) === date) ?? null
    return {
      date,
      tonight: tonight && campaignView(tonight),
      followers,
      games: venue.games,
      defaultPerk: venue.luckoPerk,
      history: campaigns
        .filter((c) => c !== tonight)
        .slice(0, 10)
        .map(campaignView),
    }
  }

  /** Joueurs touchés par l'alerte telle que remplie (aperçu avant envoi). */
  async preview(venueId: string, input: Input, now = new Date()) {
    const venue = await this.partnerVenue(venueId)
    const slot = this.slot(venue, input, now)
    const { followers, nearby } = await this.audience(venueId, slot, now)
    return {
      followers: followers.length,
      nearby: nearby.length,
      total: followers.length + nearby.length,
    }
  }

  async send(venueId: string, input: Input, author: User, now = new Date()) {
    const venue = await this.partnerVenue(venueId)
    const date = localDateTime(now).date
    const startMinute = minuteOf(input.startTime)
    const sent = await this.prisma.fillTonightCampaign.count({
      where: { venueId, localDate: fromLocalDate(date) },
    })
    const blocker = fillTonightBlocker({
      alreadySent: sent > 0,
      nowMinute: localDateTime(now).minute,
      startMinute,
    })
    if (blocker) throw new ConflictException(blocker)
    const games = venue.games.filter((g) => input.gameIds.includes(g.id))
    if (games.length !== new Set(input.gameIds).size)
      throw new BadRequestException('Choisis parmi les jeux du lieu')
    const slot = this.slot(venue, input, now)
    const { followers, nearby } = await this.audience(venueId, slot, now, author.id)

    try {
      const campaign = await this.prisma.$transaction(async (tx) => {
        const event = await tx.event.create({
          data: {
            venueId,
            type: 'GAME_NIGHT',
            title: fillTonightTitle(games),
            description: fillTonightDescription(input.message, input.perk),
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            capacity: input.places,
            registrationMode: 'IN_APP',
            status: 'PUBLISHED',
            createdById: author.id,
            // Annoncée par l'alerte elle-même, pas par la notification « nouvel événement »
            announcedAt: now,
            games: { connect: games.map((g) => ({ id: g.id })) },
          },
          select: { id: true },
        })
        const created = await tx.fillTonightCampaign.create({
          data: {
            venueId,
            eventId: event.id,
            localDate: fromLocalDate(date),
            message: input.message,
            perk: input.perk,
            createdById: author.id,
          },
          select: { id: true },
        })
        await tx.venueAlert.createMany({
          data: [
            ...followers.map((userId) => ({ userId, follower: true })),
            ...nearby.map((userId) => ({ userId, follower: false })),
          ].map((a) => ({
            ...a,
            venueId,
            kind: 'FILL_TONIGHT' as const,
            campaignId: created.id,
            sentAt: now,
          })),
        })
        await this.push.notify(
          [...followers, ...nearby],
          'VENUES',
          {
            title: `${venue.name} t’attend ce soir`,
            body: `${input.message} · ${eventWhen(slot.startsAt)}${input.perk ? ` · ${input.perk}` : ''}`,
            url: `/events/${event.id}`,
          },
          tx,
        )
        return tx.fillTonightCampaign.findUniqueOrThrow({
          where: { id: created.id },
          include: campaignInclude,
        })
      })
      this.realtime.changed({ type: 'event', id: campaign.eventId })
      return campaignView(campaign)
    } catch (error) {
      // Deux envois simultanés : la contrainte (lieu, soir) n'en garde qu'un
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException(
          'Une alerte est déjà partie ce soir : une seule par soir et par lieu.',
        )
      throw error
    }
  }

  /** Lieu partenaire publié, avec ses jeux ; 403 sinon. */
  private async partnerVenue(venueId: string) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: {
        id: true,
        name: true,
        isPartner: true,
        luckoPerk: true,
        latitude: true,
        longitude: true,
        acceptsUnaccompaniedMinors: true,
        games: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
      },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    if (!venue.isPartner)
      throw new ForbiddenException('« Remplir ce soir » est réservé aux lieux partenaires')
    return venue
  }

  private slot(venue: FillSlot['venue'], input: Input, now: Date): FillSlot {
    const startMinute = minuteOf(input.startTime)
    const times = occurrenceTimes(
      localDateTime(now).date,
      startMinute,
      durationOf(input.startTime, input.endTime),
    )
    return { venue, gameIds: input.gameIds, ...times }
  }

  /** Abonnés et joueurs dans un carré de MAX_RADIUS_KM autour du lieu, filtrés par les règles. */
  private async audience(venueId: string, slot: FillSlot, now: Date, exclude?: string) {
    const lat = slot.venue.latitude ?? 0
    const lng = slot.venue.longitude ?? 0
    const dLat = MAX_RADIUS_KM / KM_PER_DEGREE
    const dLng = MAX_RADIUS_KM / (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180))
    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        suspendedAt: null,
        pseudo: { not: null },
        ...(exclude ? { id: { not: exclude } } : {}),
        OR: [
          { venueFollows: { some: { venueId } } },
          {
            latitude: { gte: lat - dLat, lte: lat + dLat },
            longitude: { gte: lng - dLng, lte: lng + dLng },
          },
        ],
      },
      select: {
        id: true,
        birthDate: true,
        parentId: true,
        latitude: true,
        longitude: true,
        searchRadiusKm: true,
        availability: true,
        notificationsOff: true,
        playedGames: { select: { id: true } },
        venueFollows: { where: { venueId }, select: { notifyPush: true } },
      },
    })
    const counts = await this.prisma.venueAlert.groupBy({
      by: ['userId'],
      where: {
        kind: 'FILL_TONIGHT',
        sentAt: { gte: startOfLocalDay(now) },
        userId: { in: users.map((u) => u.id) },
      },
      _count: { _all: true },
    })
    const today = new Map(counts.map((c) => [c.userId, c._count._all]))
    const candidates: FillCandidate[] = users.map(
      ({ playedGames, venueFollows, notificationsOff, ...u }) => ({
        ...u,
        notificationsOff: notificationsOff as NotificationTopic[],
        playedGameIds: playedGames.map((g) => g.id),
        follow: venueFollows[0] ?? null,
        alertsToday: today.get(u.id) ?? 0,
      }),
    )
    return fillTonightAudience(candidates, slot, now)
  }
}
