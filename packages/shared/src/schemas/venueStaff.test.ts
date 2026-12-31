import { describe, expect, it } from 'vitest'
import {
  venueClaimCreateSchema,
  venueClaimDecisionSchema,
  venueProposalSchema,
  venueStaffAddSchema,
} from './venueStaff'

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

describe('venueProposalSchema', () => {
  const place = {
    name: 'La Taverne des Dés',
    type: 'GAME_BAR',
    address: '21 cours de la Somme',
    city: 'Bordeaux',
    latitude: 44.83,
    longitude: -0.57,
  }

  it('un joueur propose un lieu sans dire qui il est', () => {
    expect(venueProposalSchema.parse(place)).toMatchObject({ manages: false, message: '' })
  })

  it('le gérant dit qui il est dans le lieu', () => {
    expect(venueProposalSchema.safeParse({ ...place, manages: true }).success).toBe(false)
    expect(
      venueProposalSchema.safeParse({ ...place, manages: true, message: 'Gérante depuis 2021' })
        .success,
    ).toBe(true)
  })

  it('refuse une adresse qui ne vient pas de la liste', () => {
    expect(venueProposalSchema.safeParse({ ...place, address: '', city: '' }).success).toBe(false)
  })
})
