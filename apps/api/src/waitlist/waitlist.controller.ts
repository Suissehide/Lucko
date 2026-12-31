import { type JoinWaitlistInput, joinWaitlistSchema } from '@lucko/shared'
import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common'
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { Public } from '../auth/auth.decorators'
import { CaptchaGuard } from '../auth/captcha.guard'
import { ZodBody } from '../common/zod'
import { PrismaService } from '../prisma/prisma.service'

@ApiTags('waitlist')
@Controller('waitlist')
export class WaitlistController {
  constructor(private readonly prisma: PrismaService) {}

  /** Inscription à la liste d'attente. Même réponse si l'e-mail est déjà inscrit : on ne révèle pas qui l'est. */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 10 * 60_000 } })
  @Public()
  @UseGuards(CaptchaGuard)
  @HttpCode(204)
  @ApiNoContentResponse()
  async join(@ZodBody(joinWaitlistSchema) { email, city }: JoinWaitlistInput) {
    await this.prisma.waitlistEntry.createMany({
      data: [{ email, city: city || null }],
      skipDuplicates: true,
    })
  }
}
