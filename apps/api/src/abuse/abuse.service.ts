import { addDays, localDateTime } from '@lucko/shared'
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common'
import { JobsService } from '../jobs/jobs.service'
import { PrismaService } from '../prisma/prisma.service'

const PURGE_JOB = 'abuse.purge'
const RETENTION_DAYS = 90

/** Journal des limites dépassées (LKO-22), pour repérer les comptes à surveiller. */
@Injectable()
export class AbuseService implements OnModuleInit {
  private readonly logger = new Logger('Abuse')

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  async onModuleInit() {
    await this.jobs.handle(
      PURGE_JOB,
      async () => {
        await this.prisma.abuseEvent.deleteMany({
          where: { day: { lt: new Date(addDays(today(), -RETENTION_DAYS)) } },
        })
      },
      { cron: '30 4 * * *' },
    )
  }

  /** Une ligne par joueur, route et jour : un flood n'en remplit pas la table. N'échoue jamais. */
  async record(userId: string, route: string) {
    const key = { userId, route, day: new Date(today()) }
    await this.prisma.abuseEvent
      .upsert({
        where: { userId_day_route: key },
        create: key,
        update: { count: { increment: 1 } },
      })
      .catch((error) => this.logger.error('Dépassement non journalisé', error))
  }
}

const today = () => localDateTime(new Date()).date
