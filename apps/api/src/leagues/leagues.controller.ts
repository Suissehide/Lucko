import {
  leagueInputSchema,
  leagueListQuerySchema,
  leagueSchema,
  leagueSummarySchema,
} from '@lucko/shared'
import { Controller, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { Public, VenueRoles } from '../auth/auth.decorators'
import { ZodBody, ZodQuery, ZodResponse } from '../common/zod'
import { LeaguesService } from './leagues.service'

/** Ligues du lieu (LKO-70), tenues par le gérant ; le staff les consulte. */
@ApiTags('leagues')
@Controller('venues/:venueId/leagues')
@VenueRoles('MANAGER', 'STAFF')
export class VenueLeaguesController {
  constructor(private readonly leagues: LeaguesService) {}

  @Get()
  @ZodResponse(z.array(leagueSummarySchema))
  list(@Param('venueId') venueId: string) {
    return this.leagues.list(venueId)
  }

  @Post()
  @VenueRoles('MANAGER')
  @ZodResponse(leagueSchema, 201)
  create(
    @Param('venueId') venueId: string,
    @ZodBody(leagueInputSchema) body: z.output<typeof leagueInputSchema>,
  ) {
    return this.leagues.create(venueId, body)
  }

  @Get(':leagueId')
  @ZodResponse(leagueSchema)
  get(@Param('venueId') venueId: string, @Param('leagueId') leagueId: string) {
    return this.leagues.get(leagueId, venueId)
  }

  @Patch(':leagueId')
  @VenueRoles('MANAGER')
  @ZodResponse(leagueSchema)
  update(
    @Param('venueId') venueId: string,
    @Param('leagueId') leagueId: string,
    @ZodBody(leagueInputSchema) body: z.output<typeof leagueInputSchema>,
  ) {
    return this.leagues.update(venueId, leagueId, body)
  }

  /** Clôture la ligue : 409 tant qu'un de ses tournois n'est pas clôturé. */
  @Post(':leagueId/close')
  @VenueRoles('MANAGER')
  @ZodResponse(leagueSchema, 201)
  close(@Param('venueId') venueId: string, @Param('leagueId') leagueId: string) {
    return this.leagues.close(venueId, leagueId)
  }
}

/** Côté joueurs : les ligues d'un lieu et leur classement, sans compte. */
@ApiTags('leagues')
@Controller('leagues')
export class LeaguesController {
  constructor(private readonly leagues: LeaguesService) {}

  @Public()
  @Get()
  @ZodResponse(z.array(leagueSummarySchema))
  list(@ZodQuery(leagueListQuerySchema) { venueId }: z.output<typeof leagueListQuerySchema>) {
    return this.leagues.list(venueId)
  }

  @Public()
  @Get(':id')
  @ZodResponse(leagueSchema)
  get(@Param('id') id: string) {
    return this.leagues.get(id)
  }
}
