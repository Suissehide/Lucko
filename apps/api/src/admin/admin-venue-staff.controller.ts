import {
  adminVenueClaimQuerySchema,
  adminVenueClaimSchema,
  venueClaimDecisionSchema,
  venueClaimSchema,
  venueStaffAddSchema,
  venueStaffMemberSchema,
} from '@lucko/shared'
import { Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { CurrentUser } from '../auth/auth.decorators'
import { ZodBody, ZodQuery, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { VenueStaffService } from '../venues/venue-staff.service'
import { Admin } from './admin.decorators'

/**
 * Back-office : rattacher un compte à un lieu comme gérant ou staff (LKO-168) et trancher les
 * demandes « C'est mon lieu » (LKO-173).
 */
@ApiTags('admin')
@Controller('admin')
export class AdminVenueStaffController {
  constructor(private readonly staff: VenueStaffService) {}

  @Get('venues/:id/staff')
  @Admin()
  @ZodResponse(z.array(venueStaffMemberSchema))
  list(@Param('id') id: string) {
    return this.staff.list(id)
  }

  /** Rattache le joueur au lieu avec ce rôle, ou change son rôle s'il en fait déjà partie. */
  @Put('venues/:id/staff')
  @Admin('VENUE_STAFF_SET')
  @ZodResponse(venueStaffMemberSchema)
  set(
    @Param('id') id: string,
    @ZodBody(venueStaffAddSchema) { pseudo, role }: z.output<typeof venueStaffAddSchema>,
  ) {
    return this.staff.add(id, pseudo, role, true)
  }

  /** Détache un compte du lieu, même le dernier gérant (fiche abandonnée, compte usurpé). */
  @Delete('venues/:id/staff/:userId')
  @Admin('VENUE_STAFF_REMOVE')
  @ZodResponse(venueStaffMemberSchema)
  remove(@Param('id') id: string, @Param('userId') userId: string) {
    return this.staff.remove(id, userId, true)
  }

  @Get('venue-claims')
  @Admin()
  @ZodResponse(z.array(adminVenueClaimSchema))
  claims(
    @ZodQuery(adminVenueClaimQuerySchema) { status }: z.output<typeof adminVenueClaimQuerySchema>,
  ) {
    return this.staff.adminClaims(status)
  }

  /** Accepter : le joueur devient gérant du lieu. Refuser : motif obligatoire, envoyé au joueur. */
  @Post('venue-claims/:id/decision')
  @HttpCode(200)
  @Admin('VENUE_CLAIM_DECIDE')
  @ZodResponse(venueClaimSchema)
  decide(
    @Param('id') id: string,
    @ZodBody(venueClaimDecisionSchema) {
      approve,
      reason,
    }: z.output<typeof venueClaimDecisionSchema>,
    @CurrentUser() admin: User,
  ) {
    return this.staff.decide(id, admin, approve, reason)
  }
}
