import { describe, expect, it } from 'vitest'
import {
  pairSwissRound,
  recommendedRounds,
  resultScore,
  roundRemainingSeconds,
  scoreToResult,
  standings,
  type TournamentMatchResult,
  type TournamentPlayerState,
  tournamentRatingDeltas,
} from './tournament'

const players = (n: number): TournamentPlayerState[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }))

/** Joue une ronde : le premier de chaque table gagne 2-0 (ou `winner` décide). */
function play(
  pairings: ReturnType<typeof pairSwissRound>,
  round: number,
  winner: (a: string, b: string) => string = (a) => a,
): TournamentMatchResult[] {
  return pairings.map(({ a, b }) => {
    if (!b) return { round, a, b: null, winsA: 2, winsB: 0, draws: 0 }
    const aWins = winner(a, b) === a
    return { round, a, b, winsA: aWins ? 2 : 0, winsB: aWins ? 0 : 2, draws: 0 }
  })
}

/** Tournoi suisse complet : `rounds` rondes appariées et jouées. */
function runSwiss(list: TournamentPlayerState[], rounds: number, seed = 'graine') {
  const matches: TournamentMatchResult[] = []
  for (let r = 1; r <= rounds; r++) {
    // Le plus petit numéro gagne : un classement stable et prévisible
    const pairs = pairSwissRound(list, matches, r, seed)
    matches.push(...play(pairs, r, (a, b) => (Number(a.slice(1)) < Number(b.slice(1)) ? a : b)))
  }
  return matches
}

describe('recommendedRounds', () => {
  it('suit la taille du tournoi', () => {
    expect(recommendedRounds(8)).toBe(3)
    expect(recommendedRounds(16)).toBe(4)
    expect(recommendedRounds(32)).toBe(5)
    expect(recommendedRounds(9)).toBe(4)
    expect(recommendedRounds(1)).toBe(0)
  })
})

describe('pairSwissRound', () => {
  it('ronde 1 : tout le monde joue une fois, tirage reproductible avec la même graine', () => {
    const first = pairSwissRound(players(8), [], 1, 'abc')
    expect(first).toHaveLength(4)
    expect(new Set(first.flatMap((p) => [p.a, p.b])).size).toBe(8)
    expect(pairSwissRound(players(8), [], 1, 'abc')).toEqual(first)
    expect(pairSwissRound(players(8), [], 1, 'autre')).not.toEqual(first)
  })

  it('apparie par points : les vainqueurs se rencontrent en ronde 2', () => {
    const list = players(8)
    const r1 = play(pairSwissRound(list, [], 1, 's'), 1)
    const winners = new Set(r1.map((m) => m.a))
    for (const { a, b } of pairSwissRound(list, r1, 2, 's')) {
      expect(winners.has(a)).toBe(winners.has(b as string))
    }
  })

  it('ne fait jamais rejouer le même adversaire sur 5 rondes à 12 joueurs', () => {
    const matches = runSwiss(players(12), 5)
    const seen = new Set<string>()
    for (const m of matches.filter((m) => m.b)) {
      const key = [m.a, m.b].sort().join('|')
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
  })

  it('tient à 64 joueurs sur 6 rondes, sans revanche', () => {
    const matches = runSwiss(players(64), 6, 'gros')
    const keys = matches.filter((m) => m.b).map((m) => [m.a, m.b].sort().join('|'))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('nombre impair : un bye par ronde, jamais deux fois au même joueur', () => {
    const matches = runSwiss(players(7), 3)
    const byes = matches.filter((m) => m.b === null).map((m) => m.a)
    expect(byes).toHaveLength(3)
    expect(new Set(byes).size).toBe(3)
  })

  it('donne le bye au moins bien classé', () => {
    const list = players(5)
    const r1 = play(pairSwissRound(list, [], 1, 'x'), 1)
    const r2 = pairSwissRound(list, r1, 2, 'x')
    const bye = r2.find((p) => p.b === null)?.a
    const losers = r1.filter((m) => m.b).map((m) => m.b)
    expect(losers).toContain(bye)
  })

  it('n’apparie plus un joueur qui a abandonné', () => {
    const list = players(6)
    const r1 = play(pairSwissRound(list, [], 1, 'd'), 1)
    const dropped = r1[0]?.b as string
    const r2 = pairSwissRound(
      list.map((p) => (p.id === dropped ? { ...p, dropped: true } : p)),
      r1,
      2,
      'd',
    )
    expect(r2.flatMap((p) => [p.a, p.b])).not.toContain(dropped)
    expect(r2.filter((p) => p.b === null)).toHaveLength(1)
  })

  it('accepte une revanche seulement quand elle est inévitable', () => {
    // 2 joueurs, 2 rondes : ils se rejouent forcément
    const list = players(2)
    const r1 = play(pairSwissRound(list, [], 1, 'r'), 1)
    expect(pairSwissRound(list, r1, 2, 'r')).toHaveLength(1)
  })
})

describe('standings', () => {
  it('classe par points puis départage à l’OMW%', () => {
    const list = players(4)
    const matches: TournamentMatchResult[] = [
      { round: 1, a: 'p1', b: 'p2', winsA: 2, winsB: 0, draws: 0 },
      { round: 1, a: 'p3', b: 'p4', winsA: 2, winsB: 1, draws: 0 },
      { round: 2, a: 'p1', b: 'p3', winsA: 2, winsB: 1, draws: 0 },
      { round: 2, a: 'p4', b: 'p2', winsA: 2, winsB: 0, draws: 0 },
    ]
    const table = standings(list, matches)
    // p3 et p4 ont 3 points ; p3 a affronté p1 (invaincu) et p4, p4 a affronté p3 et p2 (0 victoire)
    expect(table.map((s) => s.id)).toEqual(['p1', 'p3', 'p4', 'p2'])
    expect(table[0]).toMatchObject({ rank: 1, points: 6, wins: 2, losses: 0 })
    expect(table[1]?.omwp).toBeCloseTo(0.75)
    expect(table[2]?.omwp).toBeCloseTo((0.5 + 1 / 3) / 2)
  })

  it('plancher à 33 % et nul à 1 point', () => {
    const table = standings(players(2), [
      { round: 1, a: 'p1', b: 'p2', winsA: 1, winsB: 1, draws: 1 },
    ])
    expect(table.every((s) => s.points === 1)).toBe(true)
    expect(table.every((s) => s.mwp === 1 / 3)).toBe(true)
  })

  it('bye : 3 points, sans compter comme adversaire', () => {
    const table = standings(players(1), [
      { round: 1, a: 'p1', b: null, winsA: 2, winsB: 0, draws: 0 },
    ])
    expect(table[0]).toMatchObject({ points: 3, wins: 1, omwp: 1 / 3 })
  })
})

describe('tournamentRatingDeltas', () => {
  it('compte chaque match depuis les LK d’avant tournoi, ×1,5, sans les byes', () => {
    const before = new Map([
      ['p1', { rating: 1000, rankedGames: 30 }],
      ['p2', { rating: 1000, rankedGames: 30 }],
    ])
    const deltas = tournamentRatingDeltas(
      [
        { round: 1, a: 'p1', b: 'p2', winsA: 2, winsB: 0, draws: 0 },
        { round: 2, a: 'p1', b: null, winsA: 2, winsB: 0, draws: 0 },
      ],
      before,
    )
    // K 32 × 1,5 × (1 − 0,5) = 24
    expect(deltas.get('p1')).toMatchObject({ delta: 24, games: 1, ratingAfter: 1024 })
    expect(deltas.get('p2')).toMatchObject({ delta: -24, ratingAfter: 976 })
  })
})

describe('roundRemainingSeconds', () => {
  it('décompte jusqu’à la fin, figé en pause', () => {
    const now = new Date('2026-12-07T20:00:00Z')
    expect(
      roundRemainingSeconds({ endsAt: '2026-12-07T20:50:00Z', pausedRemainingSec: null }, now),
    ).toBe(3000)
    expect(
      roundRemainingSeconds({ endsAt: '2026-12-07T19:00:00Z', pausedRemainingSec: null }, now),
    ).toBe(0)
    expect(roundRemainingSeconds({ endsAt: null, pausedRemainingSec: 120 }, now)).toBe(120)
    expect(roundRemainingSeconds({ endsAt: null, pausedRemainingSec: null }, now)).toBeNull()
  })
})

describe('scoreToResult / resultScore', () => {
  it('convertit les scores du sélecteur dans les deux sens', () => {
    for (const score of ['2-0', '2-1', '1-1', '1-2', '0-2', 'Nul'])
      expect(resultScore(scoreToResult(score))).toBe(score)
    expect(scoreToResult('Nul')).toEqual({ winsA: 0, winsB: 0, draws: 1 })
    expect(scoreToResult('2-1')).toEqual({ winsA: 2, winsB: 1, draws: 0 })
  })

  it('ne montre rien tant que le résultat manque, et refuse un score illisible', () => {
    expect(resultScore({ winsA: null, winsB: null, draws: 0 })).toBeNull()
    expect(() => scoreToResult('abc')).toThrow()
  })
})
