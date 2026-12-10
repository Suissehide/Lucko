import { describe, expect, it } from 'vitest'
import {
  agendaGroup,
  formatAgo,
  formatDateRange,
  formatDayMonth,
  formatDistance,
  formatDuration,
  formatHour,
  formatHourBand,
  formatMinuteOfDay,
  formatPrice,
  formatRating,
  formatTime,
  metersBetween,
} from './format'

describe('formats d’affichage', () => {
  it('distance', () => {
    expect(formatDistance(783)).toBe('780 m')
    expect(formatDistance(1234)).toBe('1,2 km')
    expect(formatDistance(12_400)).toBe('12 km')
    // Place de la Bourse → cours Victor Hugo, Bordeaux : environ 700 m
    const d = metersBetween(
      { latitude: 44.8412, longitude: -0.5697 },
      { latitude: 44.8352, longitude: -0.5712 },
    )
    expect(d).toBeGreaterThan(650)
    expect(d).toBeLessThan(700)
  })

  it('prix', () => {
    expect(formatPrice(null)).toBeNull()
    expect(formatPrice(0)).toBe('Gratuit')
    expect(formatPrice(800)).toBe('8 €')
    expect(formatPrice(750)).toBe('7,50 €')
  })

  it('heure et date à l’heure de Paris, changement d’heure compris', () => {
    expect(formatTime('2026-10-06T17:30:00Z')).toBe('19:30') // heure d'été (UTC+2)
    expect(formatTime('2026-10-27T18:30:00Z')).toBe('19:30') // heure d'hiver (UTC+1)
    expect(formatDayMonth('2026-10-06T17:30:00Z')).toEqual({ day: '06', month: 'OCT' })
    expect(formatDayMonth('2026-12-31T23:30:00Z')).toEqual({ day: '01', month: 'JAN' })
  })

  it('heure de fermeture', () => {
    expect(formatMinuteOfDay(60)).toBe('1 h')
    expect(formatMinuteOfDay(19 * 60 + 30)).toBe('19 h 30')
    expect(formatMinuteOfDay(0)).toBe('minuit')
  })

  it('heure', () => {
    // 19:30 UTC = 21:30 à Paris en octobre (heure d'été)
    expect(formatHour('2026-10-03T19:30:00Z')).toBe('21 h 30')
    expect(formatHour('2026-10-03T19:00:00Z')).toBe('21 h')
    expect(formatHourBand('2026-10-03T19:00:00Z')).toBe('21H')
    expect(formatHourBand('2026-10-03T17:30:00Z')).toBe('19H30')
  })

  it('rating', () => {
    expect(formatRating(1214).replace(/\s/g, ' ')).toBe('1 214')
  })

  it('groupe de Mes parties', () => {
    const now = new Date('2026-10-04T10:00:00Z')
    expect(agendaGroup('2026-10-04T17:30:00Z', { now })).toBe('Ce soir')
    expect(agendaGroup('2026-10-09T17:30:00Z', { now })).toBe('Cette semaine')
    expect(agendaGroup('2026-10-20T17:30:00Z', { now })).toBe('Octobre')
    expect(agendaGroup('2027-01-08T17:30:00Z', { now })).toBe('Janvier 2027')
    expect(agendaGroup('2026-10-01T17:30:00Z', { now, past: true })).toBe('Octobre')
    expect(agendaGroup('2026-09-26T17:30:00Z', { now, past: true })).toBe('Septembre')
  })
})

describe('formatDuration', () => {
  it('minutes, puis heures et minutes', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(90)).toBe('1 h 30')
    expect(formatDuration(180)).toBe('3 h')
  })
})

describe('formatAgo', () => {
  const now = new Date('2026-10-06T16:00:00Z')
  const ago = (iso: string) => formatAgo(iso, { now })

  it('minutes et heures le jour même, hier, puis en jours', () => {
    expect(ago('2026-10-06T15:58:30Z')).toBe('il y a 1 min')
    expect(ago('2026-10-06T13:00:00Z')).toBe('il y a 3 h')
    expect(ago('2026-10-05T20:00:00Z')).toBe('hier')
    expect(ago('2026-10-02T16:00:00Z')).toBe('il y a 4 j')
  })
})

describe('formatDateRange (LKO-201)', () => {
  it('un jour, un mois, deux mois', () => {
    expect(formatDateRange('2026-11-01', '2026-11-01')).toBe('1er nov.')
    expect(formatDateRange('2026-12-23', '2026-12-27')).toBe('23 – 27 déc.')
    expect(formatDateRange('2026-12-26', '2027-01-23')).toBe('26 déc. – 23 janv.')
  })
})
