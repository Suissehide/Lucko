import {
  fillTonightAudienceSchema,
  fillTonightCampaignSchema,
  fillTonightInputSchema,
  fillTonightViewSchema,
} from '@lucko/shared'
import { Controller, Get, Param, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { z } from 'zod'
import { CurrentUser, VenueRoles } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { FillTonightService } from './fill-tonight.service'

type Input = z.output<typeof fillTonightInputSchema>

/** « Remplir ce soir » (LKO-93) : réservé au gérant d'un lieu partenaire. */
@ApiTags('fill-tonight')
@Controller('venues/:venueId/fill-tonight')
@VenueRoles('MANAGER')
export class FillTonightController {
  constructor(private readonly fill: FillTonightService) {}

  @Get()
  @ZodResponse(fillTonightViewSchema)
  view(@Param('venueId') venueId: string) {
    return this.fill.view(venueId)
  }

  /** Nombre de joueurs touchés, sans rien envoyer. */
  @Post('preview')
  @ZodResponse(fillTonightAudienceSchema, 201)
  preview(@Param('venueId') venueId: string, @ZodBody(fillTonightInputSchema) body: Input) {
    return this.fill.preview(venueId, body)
  }

  /** Ouvre la soirée et envoie l'alerte. 409 : déjà une alerte ce soir, ou début dans moins d'une heure. */
  @Post()
  @ZodResponse(fillTonightCampaignSchema, 201)
  send(
    @Param('venueId') venueId: string,
    @ZodBody(fillTonightInputSchema) body: Input,
    @CurrentUser() user: User,
  ) {
    return this.fill.send(venueId, body, user)
  }
}
