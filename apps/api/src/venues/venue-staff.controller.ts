import {
  myVenueClaimSchema,
  venueClaimCreateSchema,
  venueClaimSchema,
  venueStaffAddSchema,
  venueStaffMemberSchema,
  venueStaffRoleSchema,
} from '@lucko/shared'
import { Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { CurrentUser, VenueRoles } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { VenueStaffService } from './venue-staff.service'

/**
 * Espace lieu, côté gérant : son équipe (LKO-169). Les droits de chaque rôle (LKO-170) sont posés
 * route par route avec `@VenueRoles` : le staff scanne et pointe, le gérant fait tout.
 */
@ApiTags('venues')
@Controller('venues/:venueId')
export class VenueStaffController {
  constructor(private readonly staff: VenueStaffService) {}

  @Get('staff')
  @VenueRoles('MANAGER')
  @ZodResponse(z.array(venueStaffMemberSchema))
  list(@Param('venueId') venueId: string) {
    return this.staff.list(venueId)
  }

  /** Ajoute un joueur à l'équipe par son pseudo. 404 : pseudo inconnu ; 409 : déjà membre, mineur, suspendu. */
  @Post('staff')
  @VenueRoles('MANAGER')
  @ZodResponse(venueStaffMemberSchema, 201)
  add(
    @Param('venueId') venueId: string,
    @ZodBody(venueStaffAddSchema) { pseudo, role }: z.output<typeof venueStaffAddSchema>,
    @CurrentUser() user: User,
  ) {
    return this.staff.add(venueId, pseudo, role, user.role === 'ADMIN')
  }

  /** 409 : le dernier gérant ne peut pas passer staff. */
  @Patch('staff/:userId')
  @VenueRoles('MANAGER')
  @ZodResponse(venueStaffMemberSchema)
  setRole(
    @Param('venueId') venueId: string,
    @Param('userId') userId: string,
    @ZodBody(venueStaffRoleSchema) { role }: z.output<typeof venueStaffRoleSchema>,
    @CurrentUser() user: User,
  ) {
    return this.staff.setRole(venueId, userId, role, user.role === 'ADMIN')
  }

  /** Retire un membre. 409 : le dernier gérant ne peut pas être retiré. */
  @Delete('staff/:userId')
  @VenueRoles('MANAGER')
  @ZodResponse(venueStaffMemberSchema)
  remove(
    @Param('venueId') venueId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: User,
  ) {
    return this.staff.remove(venueId, userId, user.role === 'ADMIN')
  }

  /** Quitter l'équipe du lieu, pour tout membre (sauf le dernier gérant). */
  @Post('staff/leave')
  @VenueRoles('MANAGER', 'STAFF')
  @ZodResponse(venueStaffMemberSchema, 201)
  leave(@Param('venueId') venueId: string, @CurrentUser() user: User) {
    return this.staff.remove(venueId, user.id, false)
  }

  /** « C'est mon lieu » (LKO-172) : ma dernière demande pour ce lieu, null si aucune. */
  @Get('claim')
  @ZodResponse(myVenueClaimSchema)
  async myClaim(@Param('venueId') venueId: string, @CurrentUser() user: User) {
    return { claim: await this.staff.myClaim(venueId, user.id) }
  }

  /** Demander à gérer la fiche ; l'équipe Lucko vérifie puis accepte ou refuse (LKO-173). */
  @Post('claim')
  @ZodResponse(venueClaimSchema, 201)
  claim(
    @Param('venueId') venueId: string,
    @ZodBody(venueClaimCreateSchema) body: z.output<typeof venueClaimCreateSchema>,
    @CurrentUser() user: User,
  ) {
    return this.staff.claim(venueId, user, body)
  }
}
