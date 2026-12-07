import { Module } from '@nestjs/common'
import {
  TournamentsController,
  TournamentTvController,
  VenueTournamentsController,
} from './tournaments.controller'
import { TournamentsService } from './tournaments.service'

@Module({
  controllers: [VenueTournamentsController, TournamentsController, TournamentTvController],
  providers: [TournamentsService],
})
export class TournamentsModule {}
