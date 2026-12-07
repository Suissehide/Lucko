import { standings } from '@lucko/shared'
import { describe, expect, it } from 'vitest'
import {
  bracketOf,
  closeError,
  engineMatches,
  nextStep,
  podResults,
  reportOutcome,
  resultError,
  roundName,
  roundsTotal,
  startError,
  timerAfter,
  tournamentPlayers,
  withBracket,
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
    const swiss = { structure: 'SWISS' as const, roundsPlanned: null, topCut: 0 }
    expect(roundsTotal({ ...swiss, roundsPlanned: 5 }, 8)).toBe(5)
    expect(roundsTotal(swiss, 8)).toBe(3)
    expect(roundsTotal(swiss, 2)).toBe(1)
    // Suisse + top 8 : 3 rondes de bracket en plus
    expect(roundsTotal({ ...swiss, topCut: 8 }, 16)).toBe(4 + 3)
    expect(roundsTotal({ ...swiss, structure: 'ELIMINATION' }, 6)).toBe(3)
    expect(roundsTotal({ ...swiss, structure: 'PODS' }, 12)).toBe(3)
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

describe('nextStep', () => {
  const swiss = { structure: 'SWISS' as const, roundsPlanned: 3, topCut: 0 }

  it('attend tous les résultats, sauf les byes', () => {
    const round = {
      number: 1,
      phase: 'SWISS' as const,
      matches: [match(), match({ playerBId: null })],
    }
    expect(nextStep(swiss, round, 8)).toBe('1 table attend son résultat')
  })

  it('enchaîne suisse, coupure, bracket, puis renvoie à la clôture', () => {
    const done = [match({ validatedAt: at, winsA: 2, winsB: 0 })]
    expect(nextStep(swiss, { number: 2, phase: 'SWISS', matches: done }, 8)).toBe('SWISS')
    expect(nextStep(swiss, { number: 3, phase: 'SWISS', matches: done }, 8)).toMatch(/clôture/)
    expect(nextStep({ ...swiss, topCut: 8 }, { number: 3, phase: 'SWISS', matches: done }, 8)).toBe(
      'CUT',
    )
    const semis = [
      match({ table: 1, validatedAt: at, winsA: 2, winsB: 0 }),
      match({ table: 2, playerAId: 'c', playerBId: 'd', validatedAt: at, winsA: 0, winsB: 2 }),
    ]
    expect(nextStep(swiss, { number: 5, phase: 'ELIMINATION', matches: semis }, 8)).toBe('BRACKET')
    expect(nextStep(swiss, { number: 6, phase: 'ELIMINATION', matches: done }, 8)).toMatch(
      /clôture/,
    )
    expect(closeError({ phase: 'ELIMINATION', matches: semis })).toMatch(/bracket/)
    expect(closeError({ phase: 'ELIMINATION', matches: done })).toBeNull()
  })

  it('compte les pods non validés', () => {
    const pods = [{ draw: false, validatedAt: null, seats: [] }]
    expect(
      nextStep({ ...swiss, structure: 'PODS' }, { number: 1, phase: 'PODS', matches: [], pods }, 8),
    ).toBe('1 table attend son résultat')
    expect(
      nextStep(
        { ...swiss, structure: 'PODS' },
        {
          number: 1,
          phase: 'PODS',
          matches: [],
          pods: [{ draw: false, seats: [], validatedAt: at }],
        },
        8,
      ),
    ).toBe('PODS')
  })
})

describe('roundName', () => {
  it('nomme les tours du bracket', () => {
    expect(roundName('SWISS', 2, 8)).toBe('Ronde 2')
    expect(roundName('ELIMINATION', 4, 4)).toBe('Quarts de finale')
    expect(roundName('ELIMINATION', 5, 2)).toBe('Demi-finales')
    expect(roundName('ELIMINATION', 6, 1)).toBe('Finale')
  })
})

describe('podResults', () => {
  it('remet les sièges dans l’ordre et ignore les pods non validés', () => {
    const seat = (userId: string, s: number, place: number | null) => ({ userId, seat: s, place })
    const pods = podResults([
      {
        number: 1,
        phase: 'PODS',
        pods: [
          { draw: false, validatedAt: at, seats: [seat('b', 2, 1), seat('a', 1, 2)] },
          { draw: false, validatedAt: null, seats: [seat('c', 1, null)] },
        ],
      },
    ])
    expect(pods[0]).toEqual({ round: 1, seats: ['a', 'b'], places: [2, 1], draw: false })
    expect(pods[1]?.places).toBeNull()
  })
})

describe('reportOutcome', () => {
  const empty = { reportedById: null, reportWinsA: null, reportWinsB: null, reportDraws: null }
  const result = { winsA: 2, winsB: 1, draws: 0 }

  it('garde la première déclaration en attente', () => {
    expect(reportOutcome(empty, 'a', result, at)).toMatchObject({
      reportedById: 'a',
      reportWinsA: 2,
    })
  })

  it('valide quand les deux joueurs disent la même chose, sinon litige', () => {
    const reported = { reportedById: 'a', reportWinsA: 2, reportWinsB: 1, reportDraws: 0 }
    expect(reportOutcome(reported, 'b', result, at)).toEqual({
      ...result,
      validatedAt: at,
      disputedAt: null,
    })
    expect(reportOutcome(reported, 'b', { winsA: 1, winsB: 2, draws: 0 }, at)).toEqual({
      disputedAt: at,
    })
    // Le même joueur corrige sa déclaration
    expect(reportOutcome(reported, 'a', { ...result, winsB: 0 }, at)).toMatchObject({
      reportWinsB: 0,
    })
  })
})

describe('withBracket', () => {
  it('met le bracket en tête une fois la finale jouée', () => {
    const players = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }))
    const swissMatches = [
      { round: 1, a: 'a', b: 'e', winsA: 2, winsB: 0, draws: 0 },
      { round: 1, a: 'b', b: 'd', winsA: 2, winsB: 0, draws: 0 },
      { round: 1, a: 'c', b: null, winsA: 2, winsB: 0, draws: 0 },
    ]
    const table = standings(players, swissMatches)
    const top4 = table.slice(0, 4).map((s) => s.id)
    const semis = bracketOf([
      match({
        table: 1,
        playerAId: top4[0],
        playerBId: top4[3],
        validatedAt: at,
        winsA: 0,
        winsB: 2,
      }),
      match({
        table: 2,
        playerAId: top4[1],
        playerBId: top4[2],
        validatedAt: at,
        winsA: 2,
        winsB: 1,
      }),
    ])
    const final = bracketOf([
      match({
        table: 1,
        playerAId: top4[3],
        playerBId: top4[1],
        validatedAt: at,
        winsA: 2,
        winsB: 0,
      }),
    ])
    const ranked = withBracket(table, [semis, final])
    expect(ranked.slice(0, 2).map((r) => [r.id, r.cut])).toEqual([
      [top4[3], 'Vainqueur'],
      [top4[1], 'Finale'],
    ])
    expect(ranked.slice(2, 4).every((r) => r.cut === 'Top 4')).toBe(true)
    expect(ranked[4]).toMatchObject({ rank: 5, cut: null })
    // Bracket pas fini : ordre du suisse, éliminés marqués
    expect(withBracket(table, [semis]).map((r) => r.id)).toEqual(table.map((r) => r.id))
  })
})

describe('resultError', () => {
  it('limite à 5 manches', () => {
    expect(resultError({ winsA: 2, winsB: 1, draws: 0 })).toBeNull()
    expect(resultError({ winsA: 3, winsB: 2, draws: 1 })).toMatch(/5 manches/)
    expect(resultError({ winsA: 1, winsB: 1, draws: 1 }, 'ELIMINATION')).toMatch(/vainqueur/)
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
