import { describe, expect, it } from 'vitest'
import { DEFAULT_LEAGUE_SCORING, leagueEventPoints, leagueStandings } from './league'

const event = (eventId: string, startsAt: string, players: [string, number][]) => ({
  eventId,
  startsAt,
  // [id, victoires], dans l'ordre du classement
  players: players.map(([id, wins], i) => ({ id, rank: i + 1, wins })),
})

describe('ligues', () => {
  it('additionne participation, victoires et places', () => {
    expect(leagueEventPoints(DEFAULT_LEAGUE_SCORING, { rank: 1, wins: 3 })).toBe(1 + 3 + 8)
    expect(leagueEventPoints(DEFAULT_LEAGUE_SCORING, { rank: 9, wins: 0 })).toBe(1)
    const s = leagueStandings(
      [
        event('e2', '2026-12-14', [
          ['b', 3],
          ['a', 2],
          ['c', 0],
        ]),
        event('e1', '2026-12-07', [
          ['a', 3],
          ['b', 2],
          ['c', 1],
        ]),
      ],
      DEFAULT_LEAGUE_SCORING,
    )
    expect(s.map((r) => [r.id, r.points])).toEqual([
      ['a', 20],
      ['b', 20],
      ['c', 9],
    ])
    // Égalité de points, même nombre de victoires et de soirées : ordre alphabétique stable
    expect(s[0]?.history.map((h) => h.eventId)).toEqual(['e1', 'e2'])
  })

  it('ne garde que les N meilleures soirées', () => {
    const scoring = { ...DEFAULT_LEAGUE_SCORING, bestOf: 1 }
    const s = leagueStandings(
      [
        event('e1', '2026-12-07', [
          ['a', 3],
          ['b', 0],
        ]),
        event('e2', '2026-12-14', [
          ['b', 3],
          ['a', 0],
        ]),
        event('e3', '2026-12-21', [['b', 3]]),
      ],
      scoring,
    )
    const b = s.find((r) => r.id === 'b')
    expect(b?.events).toBe(3)
    expect(b?.history.filter((h) => h.counted)).toHaveLength(1)
    expect(b?.points).toBe(12)
    expect(s[0]?.id).toBe('b') // 12 points, plus de victoires que a (12 points aussi)
  })
})
