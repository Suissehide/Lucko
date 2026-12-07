import {
  decklistSchema,
  podResultSchema,
  roundTimerSchema,
  tournamentConfirmSchema,
  tournamentOrgaSchema,
  tournamentPenaltySchema,
  tournamentPlayerUpdateSchema,
  tournamentPlayerViewSchema,
  tournamentQrCheckInSchema,
  tournamentReportSchema,
  tournamentResultSchema,
  tournamentSettingsSchema,
  tournamentTvSchema,
} from '@lucko/shared'
import { Controller, Get, Param, Patch, Post, Put } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { z } from 'zod'
import { CurrentUser, Public, VenueRoles } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import type { User } from '../generated/prisma/client'
import { TournamentsService } from './tournaments.service'

/**
 * Pilotage d'un tournoi par le lieu (LKO-65, 67). Le gérant règle, lance et clôture ; le staff fait le
 * check-in, saisit les résultats, tient le minuteur et passe à la ronde suivante (LKO-170).
 */
@ApiTags('tournaments')
@Controller('venues/:venueId/tournaments/:eventId')
@VenueRoles('MANAGER', 'STAFF')
export class VenueTournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Get()
  @ZodResponse(tournamentOrgaSchema)
  get(@Param('venueId') venueId: string, @Param('eventId') eventId: string) {
    return this.tournaments.orga(venueId, eventId)
  }

  /** Format, rondes, durée, classé, decklist exigée, lots. 409 après le début, sauf les lots. */
  @Patch()
  @VenueRoles('MANAGER')
  @ZodResponse(tournamentOrgaSchema)
  settings(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @ZodBody(tournamentSettingsSchema) body: z.output<typeof tournamentSettingsSchema>,
  ) {
    return this.tournaments.updateSettings(venueId, eventId, body)
  }

  /** Check-in et « payé sur place » d'un inscrit. */
  @Patch('players/:userId')
  @ZodResponse(tournamentOrgaSchema)
  player(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @Param('userId') userId: string,
    @ZodBody(tournamentPlayerUpdateSchema) body: z.output<typeof tournamentPlayerUpdateSchema>,
  ) {
    return this.tournaments.updatePlayer(venueId, eventId, userId, body)
  }

  @Post('check-in')
  @ZodResponse(tournamentOrgaSchema, 201)
  qrCheckIn(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @ZodBody(tournamentQrCheckInSchema) { token }: z.output<typeof tournamentQrCheckInSchema>,
  ) {
    return this.tournaments.qrCheckIn(venueId, eventId, token)
  }

  /** Lance le tournoi et apparie la ronde 1. 409 : moins de 2 joueurs pointés, decklists manquantes. */
  @Post('start')
  @VenueRoles('MANAGER')
  @ZodResponse(tournamentOrgaSchema, 201)
  start(@Param('venueId') venueId: string, @Param('eventId') eventId: string) {
    return this.tournaments.start(venueId, eventId)
  }

  @Post('timer')
  @ZodResponse(tournamentOrgaSchema, 201)
  timer(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @ZodBody(roundTimerSchema) body: z.output<typeof roundTimerSchema>,
  ) {
    return this.tournaments.timer(venueId, eventId, body)
  }

  @Put('matches/:matchId')
  @ZodResponse(tournamentOrgaSchema)
  result(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @Param('matchId') matchId: string,
    @ZodBody(tournamentResultSchema) body: z.output<typeof tournamentResultSchema>,
  ) {
    return this.tournaments.setResult(venueId, eventId, matchId, body)
  }

  /** Pod Commander : places de chaque siège, ou partie nulle. */
  @Put('pods/:podId')
  @ZodResponse(tournamentOrgaSchema)
  podResult(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @Param('podId') podId: string,
    @ZodBody(podResultSchema) body: z.output<typeof podResultSchema>,
  ) {
    return this.tournaments.setPodResult(venueId, eventId, podId, body)
  }

  /** Pénalité : avertissement, perte de manche, perte du match (table perdue), disqualification. */
  @Post('penalties')
  @ZodResponse(tournamentOrgaSchema, 201)
  penalty(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @ZodBody(tournamentPenaltySchema) body: z.output<typeof tournamentPenaltySchema>,
    @CurrentUser() user: User,
  ) {
    return this.tournaments.penalty(venueId, eventId, user, body)
  }

  /** Ronde suivante (suisse, top 8, tour de bracket, pods). 409 : résultats manquants, ou fin. */
  @Post('rounds/next')
  @ZodResponse(tournamentOrgaSchema, 201)
  next(@Param('venueId') venueId: string, @Param('eventId') eventId: string) {
    return this.tournaments.nextRound(venueId, eventId)
  }

  @Post('players/:userId/drop')
  @ZodResponse(tournamentOrgaSchema, 201)
  drop(
    @Param('venueId') venueId: string,
    @Param('eventId') eventId: string,
    @Param('userId') userId: string,
  ) {
    return this.tournaments.orgaDrop(venueId, eventId, userId)
  }

  /** Clôture : classement figé, LK mis à jour si le tournoi est classé. */
  @Post('close')
  @VenueRoles('MANAGER')
  @ZodResponse(tournamentOrgaSchema, 201)
  close(@Param('venueId') venueId: string, @Param('eventId') eventId: string) {
    return this.tournaments.close(venueId, eventId)
  }

  /** Nouveau lien d'écran TV : l'ancien cesse de marcher. */
  @Post('tv-token')
  @VenueRoles('MANAGER')
  @ZodResponse(tournamentOrgaSchema, 201)
  tvToken(@Param('venueId') venueId: string, @Param('eventId') eventId: string) {
    return this.tournaments.regenerateTv(venueId, eventId)
  }
}

/** Côté joueur (LKO-65, 67) : suivre le tournoi, envoyer sa decklist, abandonner. */
@ApiTags('tournaments')
@Controller('events/:id/tournament')
export class TournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Public()
  @Get()
  @ZodResponse(tournamentPlayerViewSchema)
  get(@Param('id') id: string, @CurrentUser() user?: User) {
    return this.tournaments.player(id, user)
  }

  @Put('decklist')
  @ZodResponse(tournamentPlayerViewSchema)
  decklist(
    @Param('id') id: string,
    @ZodBody(decklistSchema) { decklist }: z.output<typeof decklistSchema>,
    @CurrentUser() user: User,
  ) {
    return this.tournaments.setDecklist(id, user, decklist)
  }

  /** Déclarer le score de ma table : validé quand l'adversaire dit la même chose. */
  @Post('report')
  @ZodResponse(tournamentPlayerViewSchema, 201)
  report(
    @Param('id') id: string,
    @ZodBody(tournamentReportSchema) body: z.output<typeof tournamentReportSchema>,
    @CurrentUser() user: User,
  ) {
    return this.tournaments.report(id, user, body)
  }

  /** Confirmer le score déclaré par mon adversaire, ou le contester. */
  @Post('confirm')
  @ZodResponse(tournamentPlayerViewSchema, 201)
  confirm(
    @Param('id') id: string,
    @ZodBody(tournamentConfirmSchema) { agree }: z.output<typeof tournamentConfirmSchema>,
    @CurrentUser() user: User,
  ) {
    return this.tournaments.confirm(id, user, agree)
  }

  /** Abandonner : je finis ma ronde, puis je ne suis plus apparié. */
  @Post('drop')
  @ZodResponse(tournamentPlayerViewSchema, 201)
  async drop(@Param('id') id: string, @CurrentUser() user: User) {
    await this.tournaments.drop(id, user.id)
    return this.tournaments.player(id, user)
  }
}

/** Écran TV du lieu (LKO-68) : sans compte, par le lien secret généré par le gérant. */
@ApiTags('tournaments')
@Controller('tournaments/tv/:token')
export class TournamentTvController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Public()
  @Get()
  @ZodResponse(tournamentTvSchema)
  tv(@Param('token') token: string) {
    return this.tournaments.tv(token)
  }
}
