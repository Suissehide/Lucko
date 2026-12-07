import { Global, Module } from '@nestjs/common'
import { VenueFollowsController } from './venue-follows.controller'
import { VenueFollowsService } from './venue-follows.service'

@Global()
@Module({
  controllers: [VenueFollowsController],
  providers: [VenueFollowsService],
  exports: [VenueFollowsService],
})
export class VenueFollowsModule {}
