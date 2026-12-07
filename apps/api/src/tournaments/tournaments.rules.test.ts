import { describe, expect, it } from 'vitest'
import {
  engineMatches,
  nextRoundError,
  resultError,
  roundsTotal,
  startError,
  timerAfter,
  tournamentPlayers,
} from './tournaments.rules'

const at = new Date('2026-12-07T20:00:00Z')
const match = (
  over: Partial<Parameters<typeof engineMatches>[0][number]['matches'][number]> = {},
) => ({
  playerAId: 'a',
  playerBId: 'b',
  winsA: null,
  winsB: null,
  draws: 0,
  validatedAt: null,
  ...over,
})

describe('tournamentPlayers', () => {
  it('ne garde que les joueurs pointés, abandons compris', () => {
    expect(
      tournamentPlayers([
        { userId: 'a', checkedInAt: at, droppedAt: null },
        { userId: 'b', checkedInAt: null, droppedAt: null },
        { userId: 'c', checkedInAt: at, droppedAt: at },
      ]),
    ).toEqual([
      { id: 'a', dropped: false },
      { id: 'c', dropped: true },
    ])
  })
})

describe('roundsTotal', () => {
  it('prend les rondes prévues, sinon le nombre conseillé', () => {
    expect(roundsTotal(5, 8)).toBe(5)
    expect(roundsTotal(null, 8)).toBe(3)
    expect(roundsTotal(null, 2)).toBe(1)
  })
})

describe('engineMatches', () => {
  it('ne transmet que les résultats validés, et les byes', () => {
    const out = engineMatches([
      {
        number: 1,
        matches: [
          match({ winsA: 2, winsB: 1, validatedAt: at }),
          match({ playerAId: 'c', playerBId: 'd', winsA: 2, winsB: 0 }),
          match({ playerAId: 'e', playerBId: null }),
        ],
      },
    ])
    expect(out).toEqual([
      { round: 1, a: 'a', b: 'b', winsA: 2, winsB: 1, draws: 0 },
      { round: 1, a: 'e', b: null, winsA: 2, winsB: 0, draws: 0 },
    ])
  })
})

describe('startError', () => {
  it('exige deux joueurs pointés', () => {
    expect(startError([{ checkedInAt: at, decklist: null }], false)).toMatch(/deux joueurs/)
    expect(
      startError(
        [
          { checkedInAt: at, decklist: null },
          { checkedInAt: at, decklist: null },
        ],
        false,
      ),
    ).toBeNull()
  })

  it('exige la decklist des joueurs pointés quand elle est demandée', () => {
    expect(
      startError(
        [
          { checkedInAt: at, decklist: '4 Lightning Bolt' },
          { checkedInAt: at, decklist: ' ' },
          { checkedInAt: null, decklist: null },
        ],
        true,
      ),
    ).toBe('1 joueur pointé n’a pas encore de decklist')
  })
})

describe('nextRoundError', () => {
  it('attend tous les résultats, sauf les byes', () => {
    const round = { number: 1, matches: [match(), match({ playerBId: null })] }
    expect(nextRoundError(round, 3)).toBe('1 table attend son résultat')
  })

  it('renvoie à la clôture après la dernière ronde', () => {
    const round = { number: 3, matches: [match({ validatedAt: at })] }
    expect(nextRoundError(round, 3)).toMatch(/clôture/)
    expect(nextRoundError({ ...round, number: 2 }, 3)).toBeNull()
  })
})

describe('resultError', () => {
  it('limite à 5 manches', () => {
    expect(resultError({ winsA: 2, winsB: 1, draws: 0 })).toBeNull()
    expect(resultError({ winsA: 3, winsB: 2, draws: 1 })).toMatch(/5 manches/)
  })
})

describe('timerAfter', () => {
  const running = { endsAt: new Date(at.getTime() + 600_000), pausedRemainingSec: null }

  it('met en pause et reprend sans perdre de temps', () => {
    const paused = timerAfter(running, 'pause', 50, at)
    expect(paused).toEqual({ endsAt: null, pausedRemainingSec: 600 })
    const later = new Date(at.getTime() + 120_000)
    expect(timerAfter(paused, 'resume', 50, later).endsAt?.toISOString()).toBe(
      new Date(later.getTime() + 600_000).toISOString(),
    )
  })

  it('ajoute du temps, en pause comme en marche', () => {
    expect(timerAfter(running, 'add', 50, at, 5).endsAt?.toISOString()).toBe(
      new Date(at.getTime() + 900_000).toISOString(),
    )
    expect(timerAfter({ endsAt: null, pausedRemainingSec: 60 }, 'add', 50, at, -5)).toEqual({
      endsAt: null,
      pausedRemainingSec: 0,
    })
  })

  it('repart de la durée complète', () => {
    expect(timerAfter(running, 'restart', 50, at).endsAt?.toISOString()).toBe(
      new Date(at.getTime() + 3_000_000).toISOString(),
    )
  })
})
