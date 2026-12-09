import {
  fromLocalDateTime,
  localDateTime,
  VENUE_EVENTS_MAX_PER_DAY,
  type VenueFollowUpdate,
} from '@lucko/shared'
import { Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common'
import type { Prisma } from '../generated/prisma/client'
import { JobsService } from '../jobs/jobs.service'
import { PrismaService } from '../prisma/prisma.service'
import { PushService } from '../push/push.service'
import {
  announceDelayMs,
  announcement,
  firstOfEachSeries,
  visibleEventsFor,
} from './venue-follows.rules'

const ANNOUNCE_JOB = 'venues.announce-events'

/** Début du jour local (heure de Paris) : les plafonds quotidiens repartent à minuit. */
export const startOfLocalDay = (now = new Date()) => fromLocalDateTime(localDateTime(now).date, 0)

/**
 * Lieux suivis (LKO-63) : s'abonner, et prévenir les abonnés des nouveaux événements publiés. Les
 * publications d'une même heure partent en une notification, une série une seule fois.
 */
@Injectable()
export class VenueFollowsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly push: PushService,
  ) {}

  async onModuleInit() {
    await this.jobs.handle<{ venueId: string }>(ANNOUNCE_JOB, ({ venueId }) =>
      this.announce(venueId),
    )
  }

  async state(userId: string, venueId: string) {
    const follow = await this.prisma.venueFollow.findUnique({
      where: { userId_venueId: { userId, venueId } },
    })
    return { following: follow !== null, notifyPush: follow?.notifyPush ?? false }
  }

  /** Suivre : idempotent. 404 pour un lieu inconnu ou masqué. */
  async follow(userId: string, venueId: string) {
    const venue = await this.prisma.venue.findFirst({
      where: { id: venueId, status: 'PUBLISHED' },
      select: { id: true },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    await this.prisma.venueFollow.upsert({
      where: { userId_venueId: { userId, venueId } },
      update: {},
      create: { userId, venueId },
    })
    return this.state(userId, venueId)
  }

  async unfollow(userId: string, venueId: string) {
    await this.prisma.venueFollow.deleteMany({ where: { userId, venueId } })
    return this.state(userId, venueId)
  }

  async update(userId: string, venueId: string, { notifyPush }: VenueFollowUpdate) {
    const { count } = await this.prisma.venueFollow.updateMany({
      where: { userId, venueId },
      data: { notifyPush },
    })
    if (!count) throw new NotFoundException('Tu ne suis pas ce lieu')
    return this.state(userId, venueId)
  }

  async mine(userId: string) {
    const now = new Date()
    const follows = await this.prisma.venueFollow.findMany({
      where: { userId, venue: { status: 'PUBLISHED' } },
      orderBy: { createdAt: 'desc' },
      include: {
        venue: {
          select: {
            id: true,
            slug: true,
            name: true,
            city: true,
            quarter: true,
            isPartner: true,
            _count: {
              select: { events: { where: { status: 'PUBLISHED', startsAt: { gt: now } } } },
            },
          },
        },
      },
    })
    return follows.map(({ venue: { _count, ...venue }, notifyPush }) => ({
      ...venue,
      notifyPush,
      upcomingEventCount: _count.events,
    }))
  }

  /** Nombre d'abonnés d'un lieu (statistiques du gérant). */
  followerCount(venueId: string) {
    return this.prisma.venueFollow.count({ where: { venueId } })
  }

  /**
   * À appeler quand un lieu publie : l'annonce part en tâche de fond, un peu plus tard pour regrouper
   * les dates publiées à la suite. Avec `tx`, seulement si la transaction est validée.
   */
  published(venueId: string, tx?: Prisma.TransactionClient) {
    return this.jobs.send(ANNOUNCE_JOB, { venueId }, { startAfter: 60 }, tx)
  }

  /** Annonce aux abonnés les événements publiés pas encore annoncés ; idempotent. */
  async announce(venueId: string, now = new Date()) {
    const pending = await this.prisma.event.findMany({
      where: { venueId, announcedAt: null, status: 'PUBLISHED' },
      select: { id: true, title: true, startsAt: true, seriesId: true, minAge: true },
    })
    if (!pending.length) return
    const last = await this.prisma.venueAlert.findFirst({
      where: { venueId, kind: 'NEW_EVENTS' },
      orderBy: { sentAt: 'desc' },
      select: { sentAt: true },
    })
    const delay = announceDelayMs(last?.sentAt ?? null, now)
    if (delay > 0) {
      // Une annonce est partie il y a moins d'une heure : la suite part ensemble, à l'heure pile
      const startAfter = new Date(now.getTime() + delay)
      await this.jobs.send(
        ANNOUNCE_JOB,
        { venueId },
        { startAfter, singletonKey: `${venueId}:${startAfter.getTime()}` },
      )
      return
    }
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: { name: true, slug: true, status: true },
    })
    if (!venue) return
    await this.prisma.event.updateMany({
      where: { id: { in: pending.map((e) => e.id) } },
      data: { announcedAt: now },
    })
    const events = firstOfEachSeries(pending.filter((e) => e.startsAt > now))
    if (!events.length || venue.status !== 'PUBLISHED') return

    const since = startOfLocalDay(now)
    const followers = await this.prisma.venueFollow.findMany({
      where: { venueId, notifyPush: true, user: { deletedAt: null, suspendedAt: null } },
      select: {
        user: {
          select: {
            id: true,
            birthDate: true,
            parentId: true,
            _count: {
              select: { venueAlerts: { where: { kind: 'NEW_EVENTS', sentAt: { gte: since } } } },
            },
          },
        },
      },
    })
    // Même contenu pour tous ceux qui voient les mêmes dates : un envoi par contenu
    const batches = new Map<string, { userIds: string[]; events: typeof events }>()
    for (const { user } of followers) {
      if (user._count.venueAlerts >= VENUE_EVENTS_MAX_PER_DAY) continue
      const visible = visibleEventsFor(events, user, now)
      if (!visible.length) continue
      const key = visible.map((e) => e.id).join(',')
      const batch = batches.get(key) ?? { userIds: [], events: visible }
      batch.userIds.push(user.id)
      batches.set(key, batch)
    }
    for (const { userIds, events: visible } of batches.values()) {
      const content = announcement(venue, visible)
      if (!content) continue
      await this.prisma.venueAlert.createMany({
        data: userIds.map((userId) => ({
          userId,
          venueId,
          kind: 'NEW_EVENTS' as const,
          follower: true,
          sentAt: now,
        })),
      })
      await this.push.notify(userIds, 'VENUES', content)
    }
  }
}
