import { Module } from '@nestjs/common'
import { FillTonightController } from './fill-tonight.controller'
import { FillTonightService } from './fill-tonight.service'

@Module({
  controllers: [FillTonightController],
  providers: [FillTonightService],
})
export class FillTonightModule {}
