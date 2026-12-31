import { Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common'
import { JobsService } from '../jobs/jobs.service'
import { PrismaService } from '../prisma/prisma.service'
import { importOsmVenues } from './osm-import'
import { VenueManageController } from './venue-manage.controller'
import { VenueManageService } from './venue-manage.service'
import { VenueProposalsController } from './venue-proposals.controller'
import { VenueStaffController } from './venue-staff.controller'
import { VenueStaffService } from './venue-staff.service'

const OSM_IMPORT_JOB = 'venues-osm-import'

/** Resynchronisation mensuelle des lieux OpenStreetMap (LKO-74), le 1er à 3 h. */
@Injectable()
export class OsmImportJob implements OnModuleInit {
  private readonly logger = new Logger('OsmImport')

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  async onModuleInit() {
    await this.jobs.handle(
      OSM_IMPORT_JOB,
      async () => this.logger.log(JSON.stringify(await importOsmVenues(this.prisma))),
      { cron: '0 3 1 * *' },
    )
  }
}

@Module({
  controllers: [VenueStaffController, VenueManageController, VenueProposalsController],
  providers: [OsmImportJob, VenueStaffService, VenueManageService],
  exports: [VenueStaffService],
})
export class VenuesModule {}
