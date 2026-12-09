import { describe, expect, it } from 'vitest'
import { availabilitySlot, availableAt, fillTonightBlocker } from './fillTonight'

describe('availabilitySlot', () => {
  it('numérote jour × 3 + moment', () => {
    expect(availabilitySlot(1, 9 * 60)).toBe(0)
    expect(availabilitySlot(1, 14 * 60)).toBe(1)
    expect(availabilitySlot(5, 20 * 60 + 30)).toBe(14)
    expect(availabilitySlot(7, 18 * 60)).toBe(20)
  })
  it('sans créneau déclaré, le joueur est libre', () => {
    expect(availableAt([], 14)).toBe(true)
    expect(availableAt([2, 14], 14)).toBe(true)
    expect(availableAt([2], 14)).toBe(false)
  })
})

describe('fillTonightBlocker', () => {
  it('une alerte par soir et par lieu', () => {
    expect(fillTonightBlocker({ alreadySent: true, nowMinute: 600, startMinute: 1200 })).toMatch(
      /une seule par soir/,
    )
  })
  it('au moins une heure avant le début', () => {
    expect(fillTonightBlocker({ alreadySent: false, nowMinute: 1150, startMinute: 1200 })).toMatch(
      /plus d’une heure/,
    )
    expect(
      fillTonightBlocker({ alreadySent: false, nowMinute: 1140, startMinute: 1200 }),
    ).toBeNull()
  })
})
