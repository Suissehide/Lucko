import { MANUAL_CODE, type ScanResult } from '@lucko/shared'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { isSuspended } from '../admin/admin.rules'
import { BillingService } from '../billing/billing.service'
import { isMinor } from '../common/minors.rules'
import { loadEnv } from '../config/env'
import { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { XpService } from '../xp/xp.service'
import { businessDate, ManualCodes, qrKey, signQrToken, verifyQrToken } from './qr.rules'

/**
 * QR Lucko (LKO-77, archi §10) : jeton généré et vérifié côté serveur uniquement. Un scan au comptoir
 * d'un lieu partenaire crée la venue du soir (Visit) ; un jeton ne sert qu'une fois.
 */
@Injectable()
export class CheckinService {
  private readonly key = qrKey(loadEnv().BETTER_AUTH_SECRET)
  private readonly codes = new ManualCodes()

  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly xp: XpService,
  ) {}

  /** Avantage Lucko du lieu, saisi par son gérant ; réservé aux lieux partenaires (LKO-92). */
  async perk(venueId: string) {
    const venue = await this.partnerVenue(venueId)
    return { luckoPerk: venue.luckoPerk }
  }

  async setPerk(venueId: string, luckoPerk: string | null) {
    await this.partnerVenue(venueId)
    return this.prisma.venue.update({
      where: { id: venueId },
      data: { luckoPerk: luckoPerk || null },
      select: { luckoPerk: true },
    })
  }

  private async partnerVenue(venueId: string) {
    const venue = await this.prisma.venue.findUnique({
      where: { id: venueId },
      select: { isPartner: true, luckoPerk: true },
    })
    if (!venue) throw new NotFoundException('Lieu introuvable')
    if (!venue.isPartner)
      throw new ForbiddenException('L’avantage Lucko est réservé aux lieux partenaires')
    return venue
  }

  token(userId: string) {
    const signed = signQrToken(this.key, userId)
    return { ...signed, code: this.codes.add(signed.token, signed.expiresAt) }
  }

  /** QR Lucko vérifié : jeton lu par la caméra, ou code à 6 chiffres saisi à la main. 400 sinon. */
  verify(input: string, now = new Date()) {
    const token = MANUAL_CODE.test(input) ? this.codes.token(input, now.getTime()) : input
    if (!token)
      throw new BadRequestException(
        'Code inconnu ou expiré : demande au joueur le code affiché sous son QR Lucko',
      )
    const check = verifyQrToken(this.key, token, now)
    if ('refused' in check) throw new BadRequestException(check.refused)
    return check
  }

  /** `input` : jeton lu dans le QR, ou code à 6 chiffres saisi à la main (sans caméra). */
  async scan(venueId: string, input: string): Promise<ScanResult> {
    const now = new Date()
    const check = this.verify(input, now)
    const [venue, player] = await Promise.all([
      this.prisma.venue.findUnique({
        where: { id: venueId },
        select: { isPartner: true, luckoPerk: true },
      }),
      this.prisma.user.findUnique({
        where: { id: check.userId },
        select: {
          id: true,
          pseudo: true,
          birthDate: true,
          parentId: true,
          deletedAt: true,
          suspendedAt: true,
          suspendedUntil: true,
        },
      }),
    ])
    if (!venue) throw new NotFoundException('Lieu introuvable')
    if (!venue.isPartner) throw new ForbiddenException('Le scan est réservé aux lieux partenaires')
    if (!player || player.deletedAt || isSuspended(player, now))
      throw new BadRequestException('Ce compte Lucko n’est plus actif')

    let alreadyScanned = false
    try {
      await this.prisma.visit.create({
        data: {
          userId: check.userId,
          venueId,
          source: 'QR_SCAN',
          businessDate: new Date(`${businessDate(now)}T00:00:00Z`),
          qrNonce: check.nonce,
          ...(await this.billing.visitFields(this.prisma, venueId, check.userId)),
        },
      })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'))
        throw error
      // Nonce déjà vu : capture rejouée ; sinon le joueur est déjà passé ce soir (scan ou pointage)
      if (await this.prisma.visit.findUnique({ where: { qrNonce: check.nonce } }))
        throw new ConflictException('QR déjà utilisé : demande au joueur de rouvrir son QR Lucko')
      alreadyScanned = true
    }
    // Le scan valide la présence dans ses rooms du soir ici : XP de participation (LKO-89)
    if (!alreadyScanned) await this.xp.scanned(check.userId, venueId, businessDate(now))
    return {
      pseudo: player.pseudo,
      minor: isMinor(player, now),
      perk: venue.luckoPerk,
      alreadyScanned,
    }
  }
}
