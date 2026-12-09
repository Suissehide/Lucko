import { describe, expect, it } from 'vitest'
import {
  distinctPlayers,
  eveningWindow,
  hoursError,
  photoLimitError,
  sameIds,
} from './venue-manage.rules'

const range = (weekday: number, opens: number, closes: number) => ({
  weekday,
  opensAtMinute: opens * 60,
  closesAtMinute: closes * 60,
})

describe('hoursError', () => {
  it('accepte une semaine classique, plages du midi et du soir comprises', () => {
    expect(hoursError([range(2, 11, 14), range(2, 17, 23), range(5, 14, 2)])).toBeNull()
  })

  it('refuse deux plages qui se chevauchent le même jour', () => {
    expect(hoursError([range(3, 14, 19), range(3, 18, 23)])).toBe(
      'Deux plages se chevauchent le mercredi',
    )
  })

  it('compte la fermeture après minuit dans la plage', () => {
    expect(hoursError([range(6, 17, 2), range(6, 23, 23.5)])).toBe(
      'Deux plages se chevauchent le samedi',
    )
  })

  it('accepte des plages bout à bout', () => {
    expect(hoursError([range(1, 10, 14), range(1, 14, 18)])).toBeNull()
  })

  it('limite à 3 plages par jour', () => {
    expect(hoursError([range(7, 8, 9), range(7, 10, 11), range(7, 12, 13), range(7, 14, 15)])).toBe(
      '3 plages au plus le dimanche',
    )
  })
})

describe('photoLimitError', () => {
  it('laisse ajouter jusqu’à 10 photos', () => {
    expect(photoLimitError(9)).toBeNull()
    expect(photoLimitError(10)).toMatch(/10 photos au plus/)
  })
})

describe('sameIds', () => {
  it('exige les mêmes photos, chacune une fois', () => {
    expect(sameIds(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true)
    expect(sameIds(['a', 'b'], ['a', 'a'])).toBe(false)
    expect(sameIds(['a', 'b'], ['a'])).toBe(false)
    expect(sameIds(['a', 'b'], ['a', 'z'])).toBe(false)
  })
})

describe('eveningWindow', () => {
  it('va de 6 h à 6 h le lendemain, heure de Paris', () => {
    const { from, to } = eveningWindow('2026-12-07')
    expect(from.toISOString()).toBe('2026-12-07T05:00:00.000Z')
    expect(to.toISOString()).toBe('2026-12-08T05:00:00.000Z')
  })

  it('suit le passage à l’heure d’été', () => {
    const { from, to } = eveningWindow('2027-03-27')
    expect(from.toISOString()).toBe('2027-03-27T05:00:00.000Z')
    expect(to.toISOString()).toBe('2027-03-28T04:00:00.000Z')
  })
})

describe('distinctPlayers', () => {
  it('compte une seule fois un joueur inscrit et dans une room', () => {
    expect(distinctPlayers(['lea', 'sam'], ['sam', 'maya'], [])).toBe(3)
  })
})
