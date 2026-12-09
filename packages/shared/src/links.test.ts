import { describe, expect, it } from 'vitest'
import { eventSlug, googleCalendarUrl, idFromSlug, shareLink, slugify } from './links'

describe('slugify', () => {
  it('sans accents ni ponctuation', () => {
    expect(slugify('Soirée Commander : bracket 3 !')).toBe('soiree-commander-bracket-3')
    expect(slugify('Pokémon JCC — Standard')).toBe('pokemon-jcc-standard')
    expect(slugify('!!!')).toBe('')
  })
})

describe('eventSlug', () => {
  it('titre, date locale (Paris) et id ; l’id se relit en fin de slug', () => {
    // 23 h 30 UTC le 11 = 0 h 30 le 12 à Paris
    const slug = eventSlug({
      id: 'cmx123',
      title: 'Soirée Lorcana',
      startsAt: '2026-12-11T23:30:00Z',
    })
    expect(slug).toBe('soiree-lorcana-2026-12-12-cmx123')
    expect(idFromSlug(slug)).toBe('cmx123')
    expect(idFromSlug('cmx123')).toBe('cmx123')
    // Ids avec tirets (données de démo)
    expect(idFromSlug('soiree-2026-11-22-demo-passe-soiree')).toBe('demo-passe-soiree')
    expect(idFromSlug('2026-11-22-demo-x')).toBe('demo-x')
  })
})

describe('shareLink', () => {
  it('chemins courts', () => {
    expect(shareLink.event('e1')).toBe('/e/e1')
    expect(shareLink.event('e1', true)).toBe('/t/e1')
    expect(shareLink.room('r1')).toBe('/r/r1')
    expect(shareLink.venue('le-de-fele')).toBe('/v/le-de-fele')
  })
})

describe('googleCalendarUrl', () => {
  it('dates UTC et lieu', () => {
    const url = new URL(
      googleCalendarUrl({
        title: 'Soirée',
        startsAt: new Date('2026-12-11T19:30:00Z'),
        endsAt: new Date('2026-12-11T22:30:00Z'),
        location: 'Le Dé Fêlé',
        details: 'https://lucko.fr/e/e1',
      }),
    )
    expect(url.searchParams.get('dates')).toBe('20261211T193000Z/20261211T223000Z')
    expect(url.searchParams.get('location')).toBe('Le Dé Fêlé')
  })
})
