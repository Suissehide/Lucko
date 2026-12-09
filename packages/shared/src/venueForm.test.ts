import { describe, expect, it } from 'vitest'
import {
  centsToEuros,
  clockToMinute,
  eurosToCents,
  minuteToClock,
  rangesToText,
  textToRanges,
} from './venueForm'

describe('clockToMinute', () => {
  it('lit les écritures courantes d’une heure', () => {
    expect(clockToMinute('19:30')).toBe(1170)
    expect(clockToMinute('19h30')).toBe(1170)
    expect(clockToMinute('19 h')).toBe(1140)
    expect(clockToMinute('9')).toBe(540)
    expect(clockToMinute('24:00')).toBe(0)
  })

  it('refuse une heure impossible', () => {
    expect(clockToMinute('25:00')).toBeNull()
    expect(clockToMinute('19:75')).toBeNull()
    expect(clockToMinute('soir')).toBeNull()
  })
})

describe('textToRanges', () => {
  it('lit plusieurs plages, dont une qui finit après minuit', () => {
    expect(textToRanges('11:00-14:00, 17h-1h')).toEqual({
      ranges: [
        { opensAtMinute: 660, closesAtMinute: 840 },
        { opensAtMinute: 1020, closesAtMinute: 60 },
      ],
    })
  })

  it('vide = fermé', () => {
    expect(textToRanges('  ')).toEqual({ ranges: [] })
  })

  it('signale une plage illisible', () => {
    expect(textToRanges('14:00')).toHaveProperty('error')
    expect(textToRanges('14:00-14:00')).toHaveProperty('error')
  })

  it('relit ce que rangesToText écrit', () => {
    const ranges = [{ opensAtMinute: 840, closesAtMinute: 1410 }]
    expect(rangesToText(ranges)).toBe('14:00-23:30')
    expect(textToRanges(rangesToText(ranges))).toEqual({ ranges })
    expect(minuteToClock(0)).toBe('00:00')
  })
})

describe('euros', () => {
  it('passe des centimes aux euros et retour', () => {
    expect(centsToEuros(500)).toBe('5')
    expect(centsToEuros(250)).toBe('2,50')
    expect(centsToEuros(null)).toBe('')
    expect(eurosToCents('2,50')).toBe(250)
    expect(eurosToCents('3 €')).toBe(300)
    expect(eurosToCents('')).toBeNull()
    expect(eurosToCents('deux')).toBeNaN()
  })
})
