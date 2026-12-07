import { randomUUID } from 'node:crypto'
import {
  type ClosureCreateInput,
  localDateTime,
  rangesOn,
  type VenueInfoUpdateInput,
} from '@lucko/shared'
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { businessDate } from '../checkin/qr.rules'
import { closureRange } from '../explore/explore.service'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { ImageScanService } from '../storage/image-scan.service'
import { StorageService } from '../storage/storage.service'
import { imageType } from '../users/avatar.rules'
import {
  distinctPlayers,
  eveningWindow,
  hoursError,
  photoLimitError,
  sameIds,
} from './venue-manage.rules'

const toLocalDate = (date: Date) => date.toISOString().slice(0, 10)

const manageSelect = {
  id: true,
  slug: true,
  name: true,
  type: true,
  address: true,
  city: true,
  isPartner: true,
  description: true,
  phone: true,
  website: true,
  playFeeCents: true,
  minSpendCents: true,
  transitInfo: true,
  tcgNote: true,
  boardGameNote: true,
  boardGameCount: true,
  openingHours: {
    orderBy: [{ weekday: 'asc' }, { opensAtMinute: 'asc' }],
    select: { weekday: true, opensAtMinute: true, closesAtMinute: true },
  },
  photos: {
    orderBy: { order: 'asc' },
    select: { id: true, url: true, caption: true, status: true },
  },
  games: { select: { id: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.VenueSelect

/**
 * Fiche du lieu tenue par son gérant (LKO-175 à 178) et accueil « Ce soir » de l'espace lieu (LKO-180).
 * Nom, adresse, type et accueil des mineurs restent du ressort de l'équipe Lucko.
 */
@Injectable()
export class VenueManageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly imageScan: ImageScanService,
  ) {}

  async get(venueId: string) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: manageSelect,
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    const today = localDateTime(new Date()).date
    const closures = await this.prisma.venueClosure.findMany({
      where: { venueId, endsOn: { gte: new Date(`${today}T00:00:00Z`) } },
      orderBy: { startsOn: 'asc' },
    })
    const { games, ...rest } = venue
    return {
      ...rest,
      closures: closures.map(({ venueId: _, ...c }) => ({
        ...c,
        startsOn: toLocalDate(c.startsOn),
        endsOn: toLocalDate(c.endsOn),
      })),
      gameIds: games.map((g) => g.id),
    }
  }

  async updateInfo(venueId: string, input: VenueInfoUpdateInput) {
    await this.venueOrThrow(venueId)
    await this.prisma.venue.update({
      where: { id: venueId },
      data: input as Prisma.VenueUpdateInput,
    })
    return this.get(venueId)
  }

  async setHours(
    venueId: string,
    hours: { weekday: number; opensAtMinute: number; closesAtMinute: number }[],
  ) {
    await this.venueOrThrow(venueId)
    const error = hoursError(hours)
    if (error) throw new BadRequestException(error)
    await this.prisma.$transaction([
      this.prisma.venueOpeningHours.deleteMany({ where: { venueId } }),
      this.prisma.venueOpeningHours.createMany({ data: hours.map((h) => ({ ...h, venueId })) }),
    ])
    return this.get(venueId)
  }

  async addClosure(venueId: string, input: ClosureCreateInput) {
    await this.venueOrThrow(venueId)
    const closed = input.kind === 'CLOSED'
    await this.prisma.venueClosure.create({
      data: {
        venueId,
        kind: input.kind,
        label: input.label,
        note: input.note ?? null,
        startsOn: new Date(`${input.startsOn}T00:00:00Z`),
        endsOn: new Date(`${input.endsOn}T00:00:00Z`),
        opensAtMinute: closed ? null : input.opensAtMinute,
        closesAtMinute: closed ? null : input.closesAtMinute,
      },
    })
    return this.get(venueId)
  }

  async removeClosure(venueId: string, closureId: string) {
    const { count } = await this.prisma.venueClosure.deleteMany({
      where: { id: closureId, venueId },
    })
    if (!count) throw new NotFoundException('Fermeture introuvable')
    return this.get(venueId)
  }

  /**
   * Photo envoyée par le gérant (LKO-177) : format lu dans le fichier, 10 au plus, ajoutée en dernier.
   * Analysée comme un avatar : 422 si refusée d'office ; publique une fois validée.
   */
  async addPhoto(venueId: string, file: Buffer) {
    await this.venueOrThrow(venueId)
    const type = imageType(file)
    if (!type) throw new BadRequestException('Format non pris en charge : JPEG, PNG ou WebP')
    const count = await this.prisma.venuePhoto.count({ where: { venueId } })
    const full = photoLimitError(count)
    if (full) throw new ConflictException(full)
    // Même analyse que les avatars : refusée d'office, ou en attente d'un admin au moindre doute
    const status = await this.imageScan.verdict(file, type.mime)
    if (status === 'REJECTED')
      throw new UnprocessableEntityException(
        'Cette photo ne respecte pas la charte de la communauté',
      )
    const url = await this.storage.put(
      `venues/${venueId}/${randomUUID()}.${type.ext}`,
      file,
      type.mime,
    )
    await this.prisma.venuePhoto.create({ data: { venueId, url, order: count, status } })
    return this.get(venueId)
  }

  async removePhoto(venueId: string, photoId: string) {
    const photo = await this.prisma.venuePhoto.findFirst({ where: { id: photoId, venueId } })
    if (!photo) throw new NotFoundException('Photo introuvable')
    await this.prisma.venuePhoto.delete({ where: { id: photo.id } })
    await this.storage.remove(photo.url)
    return this.get(venueId)
  }

  /** Nouvel ordre des photos : la première sert de couverture. */
  async orderPhotos(venueId: string, ids: string[]) {
    const photos = await this.prisma.venuePhoto.findMany({
      where: { venueId },
      select: { id: true },
    })
    if (
      !sameIds(
        photos.map((p) => p.id),
        ids,
      )
    )
      throw new BadRequestException('L’ordre doit reprendre toutes les photos du lieu')
    await this.prisma.$transaction(
      ids.map((id, order) => this.prisma.venuePhoto.update({ where: { id }, data: { order } })),
    )
    return this.get(venueId)
  }

  /** Jeux disponibles sur place (LKO-178) ; les jeux masqués (doublons) sont refusés. */
  async setGames(venueId: string, gameIds: string[]) {
    await this.venueOrThrow(venueId)
    const unique = [...new Set(gameIds)]
    const found = await this.prisma.game.count({ where: { id: { in: unique }, hidden: false } })
    if (found !== unique.length) throw new BadRequestException('Jeu inconnu')
    await this.prisma.venue.update({
      where: { id: venueId },
      data: { games: { set: unique.map((id) => ({ id })) } },
    })
    return this.get(venueId)
  }

  /** Accueil « Ce soir » (LKO-180) : événements, rooms et joueurs attendus de la soirée en cours. */
  async tonight(venueId: string, now = new Date()) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: { isPartner: true, openingHours: true, closures: true },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    const date = businessDate(now)
    const { from, to } = eveningWindow(date)
    const [events, rooms, visits] = await Promise.all([
      this.prisma.event.findMany({
        where: { venueId, status: 'PUBLISHED', startsAt: { gte: from, lt: to } },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          title: true,
          type: true,
          startsAt: true,
          capacity: true,
          registrationMode: true,
          registrations: {
            where: { status: { in: ['REGISTERED', 'WAITLISTED'] } },
            select: { userId: true, status: true, checkedInAt: true },
          },
        },
      }),
      this.prisma.room.findMany({
        where: {
          venueId,
          startsAt: { gte: from, lt: to },
          status: { notIn: ['CANCELLED'] },
        },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          startsAt: true,
          mode: true,
          capacity: true,
          game: { select: { name: true } },
          participants: { where: { status: 'ACCEPTED' }, select: { userId: true } },
        },
      }),
      venue.isPartner
        ? this.prisma.visit.count({
            where: {
              venueId,
              businessDate: new Date(`${date}T00:00:00Z`),
              status: { not: 'CANCELLED' },
            },
          })
        : null,
    ])
    const registered = events.flatMap((e) =>
      e.registrations.filter((r) => r.status === 'REGISTERED').map((r) => r.userId),
    )
    const inRooms = rooms.flatMap((r) => r.participants.map((p) => p.userId))
    // Ouvert ce soir : au moins une plage ce jour-là (fermetures comprises) ou un événement publié
    const open = venue.openingHours.length
      ? rangesOn(date, venue.openingHours, venue.closures.map(closureRange)).length > 0 ||
        events.length > 0
      : events.length > 0 || null
    return {
      date,
      open,
      events: events.map(({ registrations, ...e }) => ({
        ...e,
        registered: registrations.filter((r) => r.status === 'REGISTERED').length,
        waitlisted: registrations.filter((r) => r.status === 'WAITLISTED').length,
        checkedIn: registrations.filter((r) => r.checkedInAt).length,
      })),
      rooms: rooms.map(({ game, participants, ...r }) => ({
        ...r,
        game: game.name,
        players: participants.length,
      })),
      expectedPlayers: distinctPlayers(registered, inRooms),
      visits,
    }
  }

  private async venueOrThrow(venueId: string) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: { id: true },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    return venue
  }
}
