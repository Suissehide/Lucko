import { Module } from '@nestjs/common'
import { TournamentsModule } from '../tournaments/tournaments.module'
import { LeaguesController, VenueLeaguesController } from './leagues.controller'
import { LeaguesService } from './leagues.service'

@Module({
  imports: [TournamentsModule],
  controllers: [VenueLeaguesController, LeaguesController],
  providers: [LeaguesService],
})
export class LeaguesModule {}
