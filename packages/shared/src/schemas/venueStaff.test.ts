import { describe, expect, it } from 'vitest'
import { venueClaimCreateSchema, venueClaimDecisionSchema, venueStaffAddSchema } from './venueStaff'

describe('venueClaimDecisionSchema', () => {
  it('accepter sans motif, refuser avec un motif', () => {
    expect(venueClaimDecisionSchema.safeParse({ approve: true }).success).toBe(true)
    expect(venueClaimDecisionSchema.safeParse({ approve: false, reason: '  ' }).success).toBe(false)
    expect(
      venueClaimDecisionSchema.safeParse({ approve: false, reason: 'Pas de lien avec le lieu' })
        .success,
    ).toBe(true)
  })
})

describe('venueClaimCreateSchema', () => {
  it('message de 10 caractères au moins, téléphone facultatif', () => {
    expect(venueClaimCreateSchema.safeParse({ message: 'Gérant' }).success).toBe(false)
    expect(venueClaimCreateSchema.parse({ message: 'Je suis le gérant du bar' }).phone).toBe('')
  })
})

describe('venueStaffAddSchema', () => {
  it('pseudo valide et rôle connu', () => {
    expect(venueStaffAddSchema.safeParse({ pseudo: 'maya', role: 'STAFF' }).success).toBe(true)
    expect(venueStaffAddSchema.safeParse({ pseudo: 'maya', role: 'OWNER' }).success).toBe(false)
  })
})
