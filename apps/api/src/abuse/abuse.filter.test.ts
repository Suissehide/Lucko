import { type ArgumentsHost, ForbiddenException, HttpException } from '@nestjs/common'
import { SentryGlobalFilter } from '@sentry/nestjs/setup'
import { describe, expect, it, vi } from 'vitest'
import { AbuseFilter } from './abuse.filter'
import type { AbuseService } from './abuse.service'

vi.spyOn(SentryGlobalFilter.prototype, 'catch').mockReturnValue(undefined)

describe('AbuseFilter (LKO-22)', () => {
  it('journalise les 429 des joueurs connectés, avec la route, rien d’autre', () => {
    const record = vi.fn(async () => undefined)
    const filter = new AbuseFilter({ record } as unknown as AbuseService)
    const host = (user?: { id: string }) =>
      ({
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({ method: 'POST', route: { path: '/rooms' }, user }),
        }),
      }) as unknown as ArgumentsHost
    filter.catch(new ForbiddenException(), host({ id: 'u1' }))
    filter.catch(new HttpException('Doucement', 429), host())
    expect(record).not.toHaveBeenCalled()
    filter.catch(new HttpException('Doucement', 429), host({ id: 'u1' }))
    expect(record).toHaveBeenCalledWith('u1', 'POST /rooms')
  })
})
