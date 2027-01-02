import { type ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'
import type { AuthRequest } from './auth.service'

/** Limite de débit globale (LKO-22), par route et par joueur, ou par IP sans compte. `@Throttle()` la resserre. */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  override async canActivate(context: ExecutionContext) {
    return context.getType() !== 'http' || super.canActivate(context)
  }

  protected override async getTracker(request: AuthRequest) {
    return request.user?.id ?? request.ip ?? 'inconnue'
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new HttpException(
      'Doucement : attends un peu avant de réessayer',
      HttpStatus.TOO_MANY_REQUESTS,
    )
  }
}
