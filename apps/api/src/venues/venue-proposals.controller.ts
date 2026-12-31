import { venueProposalResultSchema, venueProposalSchema } from '@lucko/shared'
import { Controller, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { z } from 'zod'
import { CurrentUser } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { VenueStaffService } from './venue-staff.service'

/**
 * Lieu absent de Lucko : tout joueur connecté peut le proposer, un admin relit la fiche et la publie.
 * Le gérant qui propose son propre lieu demande du même coup à le gérer.
 */
@ApiTags('venues')
@Controller('venue-proposals')
export class VenueProposalsController {
  constructor(private readonly staff: VenueStaffService) {}

  /** 409 : le lieu a déjà sa fiche ou a déjà été proposé ; 429 : trop de propositions sur 24 h. */
  @Post()
  @ZodResponse(venueProposalResultSchema, 201)
  propose(
    @ZodBody(venueProposalSchema) body: z.output<typeof venueProposalSchema>,
    @CurrentUser() user: User,
  ) {
    return this.staff.propose(user, body)
  }
}
