import { type ArgumentsHost, Catch, HttpException, HttpStatus } from '@nestjs/common'
import * as Sentry from '@sentry/nestjs'
import { SentryGlobalFilter } from '@sentry/nestjs/setup'
import type { AuthRequest } from '../auth/auth.service'
import { AbuseService } from './abuse.service'

/** Toute réponse 429 est journalisée, quelle que soit la règle qui l'a levée (débit, rooms, chat, retours…). */
@Catch()
export class AbuseFilter extends SentryGlobalFilter {
  constructor(private readonly abuse: AbuseService) {
    super()
  }

  override catch(exception: unknown, host: ArgumentsHost) {
    if (
      host.getType() === 'http' &&
      exception instanceof HttpException &&
      exception.getStatus() === HttpStatus.TOO_MANY_REQUESTS
    ) {
      const request = host.switchToHttp().getRequest<AuthRequest>()
      const route = `${request.method} ${request.route?.path ?? request.path}`
      Sentry.addBreadcrumb({ category: 'abuse', level: 'warning', message: route })
      if (request.user) void this.abuse.record(request.user.id, route)
    }
    return super.catch(exception, host)
  }
}
