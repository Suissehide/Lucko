import { followedVenueSchema, venueFollowStateSchema, venueFollowUpdateSchema } from '@lucko/shared'
import { Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { CurrentUser } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { VenueFollowsService } from './venue-follows.service'

/** Suivre un lieu (LKO-63) : nouveaux événements et alertes « Remplir ce soir » du lieu. */
@ApiTags('venue-follows')
@Controller()
export class VenueFollowsController {
  constructor(private readonly follows: VenueFollowsService) {}

  @Get('me/followed-venues')
  @ZodResponse(z.array(followedVenueSchema))
  mine(@CurrentUser() user: User) {
    return this.follows.mine(user.id)
  }

  @Post('venues/:venueId/follow')
  @ZodResponse(venueFollowStateSchema, 201)
  follow(@Param('venueId') venueId: string, @CurrentUser() user: User) {
    return this.follows.follow(user.id, venueId)
  }

  @Delete('venues/:venueId/follow')
  @ZodResponse(venueFollowStateSchema)
  unfollow(@Param('venueId') venueId: string, @CurrentUser() user: User) {
    return this.follows.unfollow(user.id, venueId)
  }

  /** Couper ou rétablir les notifications de ce lieu sans arrêter de le suivre. */
  @Patch('venues/:venueId/follow')
  @ZodResponse(venueFollowStateSchema)
  update(
    @Param('venueId') venueId: string,
    @ZodBody(venueFollowUpdateSchema) body: z.output<typeof venueFollowUpdateSchema>,
    @CurrentUser() user: User,
  ) {
    return this.follows.update(user.id, venueId, body)
  }
}
