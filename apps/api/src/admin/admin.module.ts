import { Module } from '@nestjs/common'
import { EventsModule } from '../events/events.module'
import { VenuesModule } from '../venues/venues.module'
import { AuditInterceptor } from './admin.decorators'
import { AdminService } from './admin.service'
import { AdminCatalogController } from './admin-catalog.controller'
import { AdminFeedbackController } from './admin-feedback.controller'
import { AdminModerationController } from './admin-moderation.controller'
import { AdminVenueStaffController } from './admin-venue-staff.controller'
import { AdminWaitlistController } from './admin-waitlist.controller'

/** Back-office de l'équipe Lucko (LKO-20) : routes /admin/*, réservées au rôle ADMIN. */
@Module({
  imports: [EventsModule, VenuesModule],
  controllers: [
    AdminModerationController,
    AdminCatalogController,
    AdminWaitlistController,
    AdminFeedbackController,
    AdminVenueStaffController,
  ],
  providers: [AdminService, AuditInterceptor],
})
export class AdminModule {}
