import { describe, expect, it } from 'vitest'
import { ACCOUNT_LIMITS, accountLimits, isDisposableEmail, RECENT_ACCOUNT_LIMITS } from './limits'

describe('limites anti-abus (LKO-22)', () => {
  it('plus strictes pendant les 48 premières heures du compte', () => {
    const now = new Date('2026-12-31T12:00:00Z')
    expect(accountLimits(new Date('2026-12-29T12:00:01Z'), now)).toBe(RECENT_ACCOUNT_LIMITS)
    expect(accountLimits(new Date('2026-12-29T12:00:00Z'), now)).toBe(ACCOUNT_LIMITS)
  })

  it('reconnaît les e-mails jetables, sous-domaines et majuscules compris', () => {
    expect(isDisposableEmail('bot@yopmail.com')).toBe(true)
    expect(isDisposableEmail('bot@Sub.Mailinator.com')).toBe(true)
    expect(isDisposableEmail('maya@gmail.com')).toBe(false)
    expect(isDisposableEmail('maya@notyopmail.com')).toBe(false)
  })
})
