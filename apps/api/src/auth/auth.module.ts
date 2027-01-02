import { API_REQUESTS_PER_MINUTE } from '@lucko/shared'
import { Global, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { AuthGuard } from './auth.guard'
import { AuthService } from './auth.service'
import { RateLimitGuard } from './rate-limit.guard'

@Global()
@Module({
  // ponytail: compteurs en mémoire (une seule instance d'API), stockage partagé s'il y en a plusieurs
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: API_REQUESTS_PER_MINUTE }])],
  providers: [
    AuthService,
    // Dans cet ordre : la limite de débit compte par joueur une fois la session lue
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
