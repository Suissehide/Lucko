import { describe, expect, it } from 'vitest'
import {
  type FillCandidate,
  type FillSlot,
  fillTonightAudience,
  minorExcluded,
} from './fill-tonight.rules'

// Lundi 7 décembre 2026, 15 h à Paris
const now = new Date('2026-12-07T14:00:00Z')
const venue = { latitude: 44.84, longitude: -0.57, acceptsUnaccompaniedMinors: true }
const slot: FillSlot = {
  venue,
  gameIds: ['magic'],
  startsAt: new Date('2026-12-07T19:00:00Z'), // 20 h
  endsAt: new Date('2026-12-07T20:30:00Z'), // 21 h 30
}
const player = (id: string, over: Partial<FillCandidate> = {}): FillCandidate => ({
  id,
  birthDate: new Date('1995-01-01'),
  parentId: null,
  latitude: 44.85,
  longitude: -0.58,
  searchRadiusKm: 10,
  availability: [],
  notificationsOff: [],
  playedGameIds: ['magic'],
  follow: null,
  alertsToday: 0,
  ...over,
})

describe('fillTonightAudience', () => {
  it('joueurs proches qui jouent au jeu ciblé', () => {
    const audience = fillTonightAudience(
      [
        player('proche'),
        player('loin', { latitude: 45.5, longitude: 0.5 }),
        player('autre-jeu', { playedGameIds: ['lorcana'] }),
        player('sans-ville', { latitude: null, longitude: null }),
      ],
      slot,
      now,
    )
    expect(audience).toEqual({ followers: [], nearby: ['proche'] })
  })

  it('créneaux déclarés : libre le lundi soir (slot 2) ou rien déclaré', () => {
    const audience = fillTonightAudience(
      [player('libre', { availability: [2] }), player('pris', { availability: [5] })],
      slot,
      now,
    )
    expect(audience.nearby).toEqual(['libre'])
  })

  it('abonnés : prévenus quels que soient le jeu et la distance, sauf alertes du lieu coupées', () => {
    const audience = fillTonightAudience(
      [
        player('abonne', {
          follow: { notifyPush: true },
          latitude: 48.8,
          longitude: 2.3,
          playedGameIds: [],
        }),
        player('abonne-muet', { follow: { notifyPush: false } }),
      ],
      slot,
      now,
    )
    expect(audience).toEqual({ followers: ['abonne'], nearby: [] })
  })

  it('dédoublonne, respecte le sujet coupé et le plafond quotidien', () => {
    const audience = fillTonightAudience(
      [
        player('a', { follow: { notifyPush: true } }),
        player('a'),
        player('coupe', { notificationsOff: ['VENUES'] }),
        player('plafond', { alertsToday: 2 }),
      ],
      slot,
      now,
    )
    expect(audience).toEqual({ followers: ['a'], nearby: [] })
  })

  it('tous les jeux si aucun jeu ciblé', () => {
    const audience = fillTonightAudience(
      [player('x', { playedGameIds: [] })],
      { ...slot, gameIds: [] },
      now,
    )
    expect(audience.nearby).toEqual(['x'])
  })
})

describe('minorExcluded', () => {
  const minor = player('m', { birthDate: new Date('2010-06-01') })
  it('un mineur reçoit une soirée qui finit avant 22 h, envoyée avant 20 h', () => {
    expect(minorExcluded(minor, slot, now)).toBe(false)
  })
  it('pas après 20 h', () => {
    expect(minorExcluded(minor, slot, new Date('2026-12-07T19:05:00Z'))).toBe(true)
  })
  it('pas pour une soirée qui finit tard ou sans fin', () => {
    expect(minorExcluded(minor, { ...slot, endsAt: new Date('2026-12-07T22:30:00Z') }, now)).toBe(
      true,
    )
    expect(minorExcluded(minor, { ...slot, endsAt: null }, now)).toBe(true)
  })
  it('pas dans un bar qui refuse les moins de 16 ans seuls', () => {
    const young = player('y', { birthDate: new Date('2012-01-01') })
    const bar = { ...slot, venue: { ...venue, acceptsUnaccompaniedMinors: false } }
    expect(minorExcluded(young, bar, now)).toBe(true)
  })
  it('un adulte n’est jamais exclu', () => {
    expect(
      minorExcluded(player('adulte'), { ...slot, endsAt: null }, new Date('2026-12-07T19:05:00Z')),
    ).toBe(false)
  })
})
