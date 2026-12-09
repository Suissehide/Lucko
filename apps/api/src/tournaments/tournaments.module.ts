import { Module } from '@nestjs/common'
import { CheckinModule } from '../checkin/checkin.module'
import {
  TournamentsController,
  TournamentTvController,
  VenueTournamentsController,
} from './tournaments.controller'
import { TournamentsService } from './tournaments.service'

@Module({
  imports: [CheckinModule],
  controllers: [VenueTournamentsController, TournamentsController, TournamentTvController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
