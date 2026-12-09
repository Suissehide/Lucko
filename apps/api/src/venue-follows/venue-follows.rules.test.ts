import { describe, expect, it } from 'vitest'
import {
  announceDelayMs,
  announcement,
  firstOfEachSeries,
  visibleEventsFor,
} from './venue-follows.rules'

const at = (iso: string) => new Date(iso)
const ev = (
  id: string,
  startsAt: string,
  seriesId: string | null = null,
  minAge: number | null = null,
) => ({
  id,
  title: `Soirée ${id}`,
  startsAt: at(startsAt),
  seriesId,
  minAge,
})

describe('firstOfEachSeries', () => {
  it('garde la première date de chaque série et les dates ponctuelles', () => {
    const events = [
      ev('b', '2026-12-15T19:00:00Z', 's1'),
      ev('a', '2026-12-08T19:00:00Z', 's1'),
      ev('c', '2026-12-10T19:00:00Z'),
    ]
    expect(firstOfEachSeries(events).map((e) => e.id)).toEqual(['a', 'c'])
  })
})

describe('announceDelayMs', () => {
  const now = at('2026-12-07T18:00:00Z')
  it('tout de suite sans annonce récente', () => {
    expect(announceDelayMs(null, now)).toBe(0)
    expect(announceDelayMs(at('2026-12-07T16:00:00Z'), now)).toBe(0)
  })
  it('regroupe les publications de la même heure', () => {
    expect(announceDelayMs(at('2026-12-07T17:40:00Z'), now)).toBe(40 * 60_000)
  })
})

describe('visibleEventsFor', () => {
  it('un mineur ne reçoit pas une soirée 18+', () => {
    const now = at('2026-12-07T18:00:00Z')
    const minor = { id: 'u', birthDate: at('2011-01-01'), parentId: null }
    const events = [ev('a', '2026-12-08T19:00:00Z', null, 18), ev('b', '2026-12-09T19:00:00Z')]
    expect(visibleEventsFor(events, minor, now).map((e) => e.id)).toEqual(['b'])
  })
})

describe('announcement', () => {
  const venue = { name: 'Le Dé Fêlé', slug: 'de-fele' }
  it('une date ouvre sa fiche', () => {
    const msg = announcement(venue, [ev('a', '2026-12-11T19:30:00Z')])
    expect(msg?.url).toBe('/events/a')
    expect(msg?.title).toBe('Le Dé Fêlé : nouvel événement')
    expect(msg?.body).toContain('Soirée a')
  })
  it('plusieurs dates ouvrent la fiche du lieu', () => {
    const msg = announcement(venue, [
      ev('a', '2026-12-11T19:30:00Z'),
      ev('b', '2026-12-12T19:30:00Z'),
    ])
    expect(msg?.url).toBe('/venues/de-fele')
    expect(msg?.title).toBe('Le Dé Fêlé : 2 nouveaux événements')
  })
  it('rien à annoncer', () => {
    expect(announcement(venue, [])).toBeNull()
  })
})
