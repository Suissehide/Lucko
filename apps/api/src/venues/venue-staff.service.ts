import type { VenueStaffRole } from '@lucko/shared'
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { loadEnv } from '../config/env'
import { Prisma, type User } from '../generated/prisma/client'
import { MailService } from '../mail/mail.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  claimDecisionMail,
  claimError,
  claimReceivedMail,
  staffCandidateError,
  staffChangeError,
} from './staff.rules'

type Tx = Prisma.TransactionClient

const memberSelect = {
  role: true,
  user: { select: { id: true, pseudo: true, avatarUrl: true, avatarStatus: true } },
} satisfies Prisma.VenueStaffSelect

const toMember = ({
  role,
  user,
}: Prisma.VenueStaffGetPayload<{ select: typeof memberSelect }>) => ({
  userId: user.id,
  pseudo: user.pseudo,
  // Photo montrée seulement une fois validée par la modération, comme partout ailleurs
  avatarUrl: user.avatarStatus === 'APPROVED' ? user.avatarUrl : null,
  role,
})

const claimSelect = {
  id: true,
  status: true,
  message: true,
  reason: true,
  createdAt: true,
  decidedAt: true,
} satisfies Prisma.VenueClaimSelect

/** Le dernier gérant se joue sur une lecture puis une écriture : transaction sérialisable. */
const SERIALIZABLE = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }

/**
 * Équipe d'un lieu (LKO-168, 169) et revendications « C'est mon lieu » (LKO-172, 173).
 * Les droits de chaque rôle sont appliqués route par route avec `@VenueRoles` (LKO-170).
 */
@Injectable()
export class VenueStaffService {
  private readonly logger = new Logger(VenueStaffService.name)
  private readonly env = loadEnv()

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async list(venueId: string) {
    await this.venueOrThrow(venueId)
    const staff = await this.prisma.venueStaff.findMany({
      where: { venueId },
      orderBy: [{ role: 'asc' }, { user: { pseudo: 'asc' } }],
      select: memberSelect,
    })
    return staff.map(toMember)
  }

  /**
   * Rattache un joueur par son pseudo. Le gérant ajoute un nouveau membre (409 s'il en fait déjà partie) ;
   * l'admin (`byAdmin`) fixe le rôle, que le joueur soit déjà dans l'équipe ou non.
   */
  async add(venueId: string, pseudo: string, role: VenueStaffRole, byAdmin: boolean) {
    await this.venueOrThrow(venueId)
    const user = await this.prisma.user.findFirst({
      where: { pseudo: { equals: pseudo, mode: 'insensitive' }, deletedAt: null },
    })
    if (!user) throw new NotFoundException('Aucun joueur avec ce pseudo')
    const refused = staffCandidateError(user)
    if (refused) throw new ConflictException(refused)

    return this.prisma.$transaction(async (tx) => {
      const staff = await tx.venueStaff.findMany({ where: { venueId } })
      if (staff.some((m) => m.userId === user.id)) {
        if (!byAdmin) throw new ConflictException('Ce joueur fait déjà partie de l’équipe')
        const error = staffChangeError(staff, user.id, role, true)
        if (error) throw new ConflictException(error)
      }
      const member = await tx.venueStaff.upsert({
        where: { userId_venueId: { userId: user.id, venueId } },
        update: { role },
        create: { userId: user.id, venueId, role },
        select: memberSelect,
      })
      await this.syncGlobalRole(tx, user.id)
      return toMember(member)
    }, SERIALIZABLE)
  }

  async setRole(venueId: string, userId: string, role: VenueStaffRole, byAdmin: boolean) {
    return this.prisma.$transaction(async (tx) => {
      await this.checkChange(tx, venueId, userId, role, byAdmin)
      const member = await tx.venueStaff.update({
        where: { userId_venueId: { userId, venueId } },
        data: { role },
        select: memberSelect,
      })
      return toMember(member)
    }, SERIALIZABLE)
  }

  /** Retire un membre ; un membre peut aussi quitter l'équipe lui-même (sauf dernier gérant). */
  async remove(venueId: string, userId: string, byAdmin: boolean) {
    return this.prisma.$transaction(async (tx) => {
      await this.checkChange(tx, venueId, userId, null, byAdmin)
      const member = await tx.venueStaff.delete({
        where: { userId_venueId: { userId, venueId } },
        select: memberSelect,
      })
      await this.syncGlobalRole(tx, userId)
      return toMember(member)
    }, SERIALIZABLE)
  }

  /** Le lieu, et la dernière demande du joueur pour ce lieu (null s'il n'en a jamais fait). */
  async myClaim(venueId: string, userId: string) {
    const { status: _, ...venue } = await this.venueOrThrow(venueId)
    const claim = await this.prisma.venueClaim.findFirst({
      where: { venueId, userId },
      orderBy: { createdAt: 'desc' },
      select: claimSelect,
    })
    return { venue, claim }
  }

  async claim(venueId: string, user: User, body: { message: string; phone: string }) {
    const venue = await this.venueOrThrow(venueId)
    const refused = staffCandidateError(user)
    if (refused) throw new ConflictException(refused)
    const [staff, pending] = await Promise.all([
      this.prisma.venueStaff.count({ where: { venueId, userId: user.id } }),
      this.prisma.venueClaim.count({ where: { venueId, userId: user.id, status: 'PENDING' } }),
    ])
    const error = claimError(venue, staff > 0, pending > 0)
    if (error) throw new ConflictException(error)
    try {
      const created = await this.prisma.venueClaim.create({
        data: { venueId, userId: user.id, message: body.message, phone: body.phone },
        select: claimSelect,
      })
      await this.notifyAdmins(venue, user, body)
      return created
    } catch (e) {
      // Double envoi : l'index partiel garde une seule demande en attente
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Ta demande est déjà en cours de vérification')
      throw e
    }
  }

  /** Back-office : demandes d'un statut, les plus anciennes d'abord (premières arrivées, premières traitées). */
  async adminClaims(status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const claims = await this.prisma.venueClaim.findMany({
      where: { status },
      orderBy: { createdAt: status === 'PENDING' ? 'asc' : 'desc' },
      take: 200,
      select: {
        ...claimSelect,
        phone: true,
        venue: {
          select: {
            id: true,
            slug: true,
            name: true,
            city: true,
            _count: { select: { staff: { where: { role: 'MANAGER' } } } },
          },
        },
        user: { select: { id: true, pseudo: true, email: true } },
      },
    })
    return claims.map(({ venue: { _count, ...venue }, ...claim }) => ({
      ...claim,
      venue: { ...venue, managerCount: _count.staff },
    }))
  }

  /** Accepte (le joueur devient gérant du lieu) ou refuse une demande ; le joueur est prévenu par e-mail. */
  async decide(claimId: string, admin: User, approve: boolean, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.venueClaim.findUnique({
        where: { id: claimId },
        include: { user: true, venue: { select: { name: true } } },
      })
      if (!claim) throw new NotFoundException('Demande introuvable')
      if (claim.status !== 'PENDING') throw new ConflictException('Demande déjà tranchée')
      if (approve) {
        const refused = claim.user.deletedAt
          ? 'Ce compte a été supprimé'
          : staffCandidateError(claim.user)
        if (refused) throw new ConflictException(refused)
        await tx.venueStaff.upsert({
          where: { userId_venueId: { userId: claim.userId, venueId: claim.venueId } },
          update: { role: 'MANAGER' },
          create: { userId: claim.userId, venueId: claim.venueId, role: 'MANAGER' },
        })
        await this.syncGlobalRole(tx, claim.userId)
      }
      const decided = await tx.venueClaim.update({
        where: { id: claimId },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          reason: approve ? '' : reason,
          decidedById: admin.id,
          decidedAt: new Date(),
        },
        select: claimSelect,
      })
      const mail = claimDecisionMail(claim.user.pseudo, claim.venue.name, approve, reason)
      await this.mail.send({ to: claim.user.email, ...mail }, tx)
      return decided
    }, SERIALIZABLE)
  }

  /** Prévient chaque admin d'une nouvelle demande. Un envoi raté ne fait pas échouer la demande. */
  private async notifyAdmins(
    venue: { name: string; city: string },
    user: User,
    body: { message: string; phone: string },
  ) {
    try {
      const [admins, pending] = await Promise.all([
        this.prisma.user.findMany({
          where: { role: 'ADMIN', deletedAt: null },
          select: { email: true },
        }),
        this.prisma.venueClaim.count({ where: { status: 'PENDING' } }),
      ])
      const mail = claimReceivedMail(
        {
          venueName: venue.name,
          city: venue.city,
          pseudo: user.pseudo,
          email: user.email,
          ...body,
        },
        pending,
        this.env.APP_URL,
      )
      await Promise.all(admins.map(({ email }) => this.mail.send({ to: email, ...mail })))
    } catch (e) {
      this.logger.error(`Alerte admin non envoyée pour la revendication de ${venue.name}`, e)
    }
  }

  private async venueOrThrow(venueId: string) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: { id: true, status: true, slug: true, name: true, address: true, city: true },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    return venue
  }

  private async checkChange(
    tx: Tx,
    venueId: string,
    userId: string,
    role: VenueStaffRole | null,
    byAdmin: boolean,
  ) {
    const staff = await tx.venueStaff.findMany({ where: { venueId } })
    if (!staff.some((m) => m.userId === userId))
      throw new NotFoundException('Ce joueur ne fait pas partie de l’équipe')
    const error = staffChangeError(staff, userId, role, byAdmin)
    if (error) throw new ConflictException(error)
  }

  /**
   * Rôle global : VENUE_STAFF tant que le joueur fait partie d'au moins une équipe (filtre « Staff »
   * du back-office), PLAYER sinon. Un admin reste admin.
   */
  private async syncGlobalRole(tx: Tx, userId: string) {
    const venues = await tx.venueStaff.count({ where: { userId } })
    await tx.user.updateMany({
      where: { id: userId, role: { not: 'ADMIN' } },
      data: { role: venues > 0 ? 'VENUE_STAFF' : 'PLAYER' },
    })
  }
}
