import { describe, expect, it } from 'vitest'
import { VENUE_ROLES } from '../auth/auth.decorators'
import {
  claimError,
  claimReceivedMail,
  staffCandidateError,
  staffChangeError,
  venueProposedMail,
} from './staff.rules'
import { VenueStaffController } from './venue-staff.controller'

const now = new Date('2026-12-07T12:00:00Z')
const adult = {
  birthDate: new Date('1990-05-01'),
  parentId: null,
  suspendedAt: null,
  suspendedUntil: null,
}

describe('staffCandidateError', () => {
  it('un majeur peut rejoindre une équipe', () => {
    expect(staffCandidateError(adult, now)).toBeNull()
  })

  it('refuse un mineur, et un compte sans date de naissance (régime le plus protecteur)', () => {
    expect(staffCandidateError({ ...adult, birthDate: new Date('2010-01-01') }, now)).toMatch(
      /mineur/,
    )
    expect(staffCandidateError({ ...adult, birthDate: null }, now)).toMatch(/mineur/)
  })

  it('refuse un compte suspendu, mais plus une fois la suspension échue', () => {
    const suspended = { ...adult, suspendedAt: new Date('2026-12-01') }
    expect(staffCandidateError({ ...suspended, suspendedUntil: null }, now)).toMatch(/suspendu/)
    expect(
      staffCandidateError({ ...suspended, suspendedUntil: new Date('2026-12-05') }, now),
    ).toBeNull()
  })
})

describe('staffChangeError', () => {
  const solo = [
    { userId: 'g1', role: 'MANAGER' as const },
    { userId: 's1', role: 'STAFF' as const },
  ]
  const duo = [...solo, { userId: 'g2', role: 'MANAGER' as const }]

  it('le staff peut être promu, rétrogradé ou retiré librement', () => {
    expect(staffChangeError(solo, 's1', 'MANAGER', false)).toBeNull()
    expect(staffChangeError(solo, 's1', null, false)).toBeNull()
  })

  it('le dernier gérant ne peut ni partir ni passer staff', () => {
    expect(staffChangeError(solo, 'g1', null, false)).toMatch(/au moins un gérant/)
    expect(staffChangeError(solo, 'g1', 'STAFF', false)).toMatch(/au moins un gérant/)
    expect(staffChangeError(solo, 'g1', 'MANAGER', false)).toBeNull()
  })

  it('avec deux gérants, l’un peut partir', () => {
    expect(staffChangeError(duo, 'g1', null, false)).toBeNull()
    expect(staffChangeError(duo, 'g2', 'STAFF', false)).toBeNull()
  })

  it('un admin peut retirer le dernier gérant (fiche abandonnée, compte usurpé)', () => {
    expect(staffChangeError(solo, 'g1', null, true)).toBeNull()
  })

  it('un joueur hors de l’équipe', () => {
    expect(staffChangeError(solo, 'x', null, true)).toMatch(/ne fait pas partie/)
  })
})

describe('claimError', () => {
  const published = { status: 'PUBLISHED' }

  it('un joueur peut revendiquer un lieu publié', () => {
    expect(claimError(published, false, false)).toBeNull()
  })

  it('refuse un lieu en attente, un membre de l’équipe, une 2e demande en attente', () => {
    expect(claimError({ status: 'PENDING' }, false, false)).toMatch(/pas encore publié/)
    expect(claimError(published, true, false)).toMatch(/déjà partie/)
    expect(claimError(published, false, true)).toMatch(/déjà en cours/)
  })
})

describe('claimReceivedMail', () => {
  const claim = {
    venueName: 'La Taverne des Dés',
    city: 'Bordeaux',
    pseudo: 'Maya',
    email: 'maya@exemple.fr',
    message: 'Gérante depuis 2021 <b>',
    phone: '',
  }

  it('nomme le lieu, le joueur, et mène aux demandes du back-office', () => {
    const mail = claimReceivedMail(claim, 3, 'https://app.lucko.fr')
    expect(mail.subject).toBe('Nouvelle demande : La Taverne des Dés (Bordeaux)')
    expect(mail.html).toContain('Maya (maya@exemple.fr)')
    expect(mail.html).toContain('https://app.lucko.fr/admin/claims')
    expect(mail.html).toContain('3 demandes attendent une réponse.')
    expect(mail.html).toContain('Aucun téléphone indiqué.')
  })

  it('échappe le message du joueur', () => {
    const { html } = claimReceivedMail(claim, 1, 'https://app.lucko.fr')
    expect(html).toContain('Gérante depuis 2021 &lt;b&gt;')
    expect(html).not.toContain('2021 <b>')
  })
})

describe('venueProposedMail', () => {
  const proposal = {
    venueName: 'La Taverne des Dés',
    address: '21 cours de la Somme',
    city: 'Bordeaux',
    pseudo: null,
    email: 'maya@exemple.fr',
    manages: false,
    message: '',
    phone: '',
  }

  it('mène aux lieux à valider, sans encadré pour un simple signalement', () => {
    const mail = venueProposedMail(proposal, 'https://app.lucko.fr')
    expect(mail.subject).toBe('Nouveau lieu proposé : La Taverne des Dés (Bordeaux)')
    expect(mail.html).toContain('https://app.lucko.fr/admin/venues')
    expect(mail.html).toContain('Il ne demande pas à gérer ce lieu.')
    expect(mail.html).not.toContain('Son message')
  })

  it('cite le message et le téléphone du joueur qui dit gérer le lieu', () => {
    const { html } = venueProposedMail(
      { ...proposal, manages: true, message: 'Gérante depuis 2021', phone: '05 56 00 00 00' },
      'https://app.lucko.fr',
    )
    expect(html).toContain('Gérante depuis 2021')
    expect(html).toContain('Téléphone indiqué : 05 56 00 00 00.')
  })
})

describe('droits par rôle (LKO-170)', () => {
  const proto = VenueStaffController.prototype

  it('gérer l’équipe : gérant seulement', () => {
    for (const handler of [proto.list, proto.add, proto.setRole, proto.remove])
      expect(Reflect.getMetadata(VENUE_ROLES, handler)).toEqual(['MANAGER'])
  })

  it('quitter l’équipe : tout membre', () => {
    expect(Reflect.getMetadata(VENUE_ROLES, proto.leave)).toEqual(['MANAGER', 'STAFF'])
  })

  it('« C’est mon lieu » : tout joueur connecté', () => {
    expect(Reflect.getMetadata(VENUE_ROLES, proto.claim)).toBeUndefined()
    expect(Reflect.getMetadata(VENUE_ROLES, proto.myClaim)).toBeUndefined()
  })
})
