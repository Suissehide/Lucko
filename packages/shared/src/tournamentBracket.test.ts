import { describe, expect, it } from 'vitest'
import {
  type BracketMatch,
  bracketRounds,
  bracketSeedOrder,
  finalOrder,
  firstBracketRound,
  nextBracketRound,
} from './tournamentBracket'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i + 1}`)
const play = (
  pairings: { table: number; a: string; b: string | null }[],
  winner: (a: string, b: string) => string,
): BracketMatch[] =>
  pairings.map((p) => {
    if (!p.b) return { ...p, winsA: 2, winsB: 0 }
    const aWins = winner(p.a, p.b) === p.a
    return { ...p, winsA: aWins ? 2 : 1, winsB: aWins ? 1 : 2 }
  })
// La meilleure tête de série gagne toujours
const favourite = (a: string, b: string) => (Number(a.slice(1)) < Number(b.slice(1)) ? a : b)

describe('bracket', () => {
  it('place les têtes de série 1v8, 4v5, 2v7, 3v6', () => {
    expect(bracketSeedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6])
    expect(firstBracketRound(ids(8)).map((p) => `${p.a}-${p.b}`)).toEqual([
      's1-s8',
      's4-s5',
      's2-s7',
      's3-s6',
    ])
    expect(bracketRounds(8)).toBe(3)
    expect(bracketRounds(6)).toBe(3)
  })

  it('donne les byes de bracket aux meilleures têtes de série', () => {
    const round = firstBracketRound(ids(6))
    expect(round.filter((p) => p.b === null).map((p) => p.a)).toEqual(['s1', 's2'])
    expect(round).toHaveLength(4)
  })

  it('fait monter les vainqueurs jusqu’à la finale et classe le top 8', () => {
    const r1 = play(firstBracketRound(ids(8)), favourite)
    const r2 = play(nextBracketRound(r1), favourite)
    expect(r2.map((p) => `${p.a}-${p.b}`)).toEqual(['s1-s4', 's2-s3'])
    const r3 = play(nextBracketRound(r2), (a, b) => (a === 's2' || b === 's2' ? 's2' : a))
    expect(() => nextBracketRound(r3)).toThrow()
    const swiss = [...ids(8), 's9', 's10']
    expect(finalOrder(swiss, [r1, r2, r3])).toEqual([
      's2',
      's1',
      's3',
      's4',
      's5',
      's6',
      's7',
      's8',
      's9',
      's10',
    ])
  })

  it('refuse de passer à la suite sans vainqueur', () => {
    const r1 = firstBracketRound(ids(4)).map((p) => ({ ...p, winsA: null, winsB: null }))
    expect(() => nextBracketRound(r1)).toThrow()
  })
})
