import { describe, expect, it } from 'vitest'
import { isSeedMode, seedPlan } from './seed.rules'

describe('seedPlan', () => {
  it('ne charge que le catalogue en mode games', () => {
    expect(seedPlan('games')).toEqual({ games: true, venues: false, demo: false })
  })

  it('ajoute les lieux en mode venues, sans donnée fictive', () => {
    expect(seedPlan('venues')).toEqual({ games: true, venues: true, demo: false })
  })

  it('charge tout en mode demo', () => {
    expect(seedPlan('demo')).toEqual({ games: true, venues: true, demo: true })
  })
})

describe('isSeedMode', () => {
  it('refuse un périmètre inconnu', () => {
    expect(isSeedMode('demo')).toBe(true)
    expect(isSeedMode('prod')).toBe(false)
  })
})
