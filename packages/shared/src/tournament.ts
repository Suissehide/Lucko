import { nextRatings, RATING_FLOOR, RATING_TOURNAMENT_WEIGHT } from './rating'

// Moteur de tournoi (LKO-66, 67, 69) : rondes suisses, byes, classement et départages, LK de fin de
// tournoi. Pur et déterministe (graine) : l'API l'appelle, les tests le vérifient sans base.

/** Match d'une ronde. `b` null : bye (victoire 2-0 pour `a`). Manches gagnées par chacun et nulles. */
export type TournamentMatchResult = {
  round: number
  a: string
  b: string | null
  winsA: number
  winsB: number
  draws: number
}

export type TournamentPlayerState = {
  id: string
  /** Retiré (drop, disqualification) : gardé au classement, plus apparié. */
  dropped?: boolean
}

export type Standing = {
  id: string
  rank: number
  points: number
  wins: number
  losses: number
  draws: number
  /** Pourcentages 0 à 1, planchers à 33 % comme les règles Magic et Pokémon. */
  mwp: number
  omwp: number
  gwp: number
  ogwp: number
  dropped: boolean
}

export const MATCH_POINTS = { win: 3, draw: 1, loss: 0 } as const
const FLOOR = 1 / 3

/** Rondes suisses conseillées : 8 joueurs → 3, 16 → 4, 32 → 5 (un seul invaincu à la fin). */
export const recommendedRounds = (players: number) =>
  players < 2 ? 0 : Math.max(1, Math.ceil(Math.log2(players)))

type Line = {
  points: number
  played: number
  wins: number
  losses: number
  draws: number
  gamePoints: number
  games: number
  opponents: string[]
}

/** Bilan de chaque joueur sur les matchs joués (les byes comptent en points, pas comme adversaire). */
function lines(players: TournamentPlayerState[], matches: TournamentMatchResult[]) {
  const map = new Map<string, Line>(
    players.map((p) => [
      p.id,
      {
        points: 0,
        played: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        gamePoints: 0,
        games: 0,
        opponents: [],
      },
    ]),
  )
  const add = (id: string, won: number, lost: number, drawn: number, opponent: string | null) => {
    const line = map.get(id)
    if (!line) return
    const result = won > lost ? 'win' : won < lost ? 'loss' : 'draw'
    line.points += MATCH_POINTS[result]
    line.played += 1
    if (result === 'win') line.wins += 1
    else if (result === 'loss') line.losses += 1
    else line.draws += 1
    line.gamePoints += won * 3 + drawn
    line.games += won + lost + drawn
    if (opponent) line.opponents.push(opponent)
  }
  for (const m of matches) {
    if (m.b === null) add(m.a, 2, 0, 0, null)
    else {
      add(m.a, m.winsA, m.winsB, m.draws, m.b)
      add(m.b, m.winsB, m.winsA, m.draws, m.a)
    }
  }
  return map
}

const ratio = (value: number, max: number) => (max > 0 ? Math.max(FLOOR, value / max) : FLOOR)
const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : FLOOR

/**
 * Classement : points de match, puis OMW% (moyenne des % de victoires des adversaires), GW%, OGW%.
 * Un joueur qui a abandonné reste classé avec ses matchs joués.
 */
export function standings(
  players: TournamentPlayerState[],
  matches: TournamentMatchResult[],
): Standing[] {
  const map = lines(players, matches)
  const mwp = (id: string) => {
    const l = map.get(id)
    return l ? ratio(l.points, l.played * 3) : FLOOR
  }
  const gwp = (id: string) => {
    const l = map.get(id)
    return l ? ratio(l.gamePoints, l.games * 3) : FLOOR
  }
  const rows = players.map((p) => {
    const l = map.get(p.id) as Line
    return {
      id: p.id,
      rank: 0,
      points: l.points,
      wins: l.wins,
      losses: l.losses,
      draws: l.draws,
      mwp: mwp(p.id),
      omwp: mean(l.opponents.map(mwp)),
      gwp: gwp(p.id),
      ogwp: mean(l.opponents.map(gwp)),
      dropped: !!p.dropped,
    }
  })
  rows.sort(
    (x, y) =>
      y.points - x.points ||
      y.omwp - x.omwp ||
      y.gwp - x.gwp ||
      y.ogwp - x.ogwp ||
      x.id.localeCompare(y.id),
  )
  return rows.map((row, i) => ({ ...row, rank: i + 1 }))
}

/** Générateur pseudo-aléatoire reproductible à partir d'une graine texte (mulberry32). */
function random(seed: string) {
  let h = 1779033703
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
  let state = h >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Mélange reproductible (Fisher-Yates sur la graine). */
export function seededShuffle<T>(items: T[], seed: string) {
  const rand = random(seed)
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j] as T, out[i] as T]
  }
  return out
}

export type Pairing = { table: number; a: string; b: string | null }

const MAX_STEPS = 200_000

/** Paires sans revanche, par backtracking dans l'ordre du classement (descente si besoin) ; null si impossible. */
function pairWithoutRematch(order: string[], played: (a: string, b: string) => boolean) {
  let steps = 0
  const solve = (rest: string[]): [string, string][] | null => {
    if (rest.length === 0) return []
    const [first, ...others] = rest as [string, ...string[]]
    for (let i = 0; i < others.length; i++) {
      if (++steps > MAX_STEPS) return null
      const opponent = others[i] as string
      if (played(first, opponent)) continue
      const tail = solve(others.filter((_, j) => j !== i))
      if (tail) return [[first, opponent], ...tail]
    }
    return null
  }
  return solve(order)
}

/**
 * Appariements de la ronde `round` (LKO-66). Ronde 1 : ordre tiré au sort (graine). Ensuite : par
 * points, en évitant de rejouer un adversaire (sinon, revanche en dernier recours). Nombre impair :
 * bye au joueur le moins bien classé qui n'en a pas encore eu. Les joueurs retirés ne jouent plus.
 */
export function pairSwissRound(
  players: TournamentPlayerState[],
  matches: TournamentMatchResult[],
  round: number,
  seed: string,
): Pairing[] {
  const active = players.filter((p) => !p.dropped)
  const ranked =
    round === 1 || matches.length === 0
      ? seededShuffle(
          active.map((p) => p.id),
          `${seed}:${round}`,
        )
      : (() => {
          // Mélange d'abord, puis tri stable par points : l'ordre dans un groupe de points est tiré au sort
          const points = new Map(standings(players, matches).map((s) => [s.id, s.points]))
          return seededShuffle(
            active.map((p) => p.id),
            `${seed}:${round}`,
          ).sort((x, y) => (points.get(y) ?? 0) - (points.get(x) ?? 0))
        })()

  const hadBye = new Set(matches.filter((m) => m.b === null).map((m) => m.a))
  let bye: string | null = null
  if (ranked.length % 2 === 1) {
    bye = [...ranked].reverse().find((id) => !hadBye.has(id)) ?? (ranked.at(-1) as string)
  }
  const order = ranked.filter((id) => id !== bye)

  const met = new Set(
    matches.filter((m) => m.b !== null).flatMap((m) => [`${m.a}|${m.b}`, `${m.b}|${m.a}`]),
  )
  const played = (a: string, b: string) => met.has(`${a}|${b}`)
  const pairs =
    pairWithoutRematch(order, played) ??
    // Revanche inévitable (peu de joueurs, beaucoup de rondes) : paires dans l'ordre du classement
    Array.from(
      { length: order.length / 2 },
      (_, i) => [order[2 * i], order[2 * i + 1]] as [string, string],
    )

  const tables: Pairing[] = pairs.map(([a, b], i) => ({ table: i + 1, a, b }))
  if (bye) tables.push({ table: tables.length + 1, a: bye, b: null })
  return tables
}

/**
 * Variation de LK de chaque joueur à la clôture d'un tournoi classé (LKO-69) : chaque match joué compte
 * comme un duel, ×1,5, calculé à partir des LK d'avant le tournoi. Les byes ne comptent pas.
 */
export function tournamentRatingDeltas(
  matches: TournamentMatchResult[],
  before: Map<string, { rating: number; rankedGames: number }>,
) {
  const deltas = new Map<string, { delta: number; games: number; opponents: string[] }>()
  const bump = (id: string, delta: number, opponent: string) => {
    const current = deltas.get(id) ?? { delta: 0, games: 0, opponents: [] }
    deltas.set(id, {
      delta: current.delta + delta,
      games: current.games + 1,
      opponents: [...current.opponents, opponent],
    })
  }
  for (const m of matches) {
    if (m.b === null) continue
    const a = before.get(m.a)
    const b = before.get(m.b)
    if (!a || !b) continue
    const placeA = m.winsA > m.winsB ? 1 : m.winsA < m.winsB ? 2 : 1
    const placeB = m.winsB > m.winsA ? 1 : m.winsB < m.winsA ? 2 : 1
    const [ra, rb] = nextRatings(
      [
        { ...a, place: placeA },
        { ...b, place: placeB },
      ],
      RATING_TOURNAMENT_WEIGHT,
    )
    bump(m.a, (ra ?? a.rating) - a.rating, m.b)
    bump(m.b, (rb ?? b.rating) - b.rating, m.a)
  }
  return new Map(
    [...deltas].map(([id, d]) => {
      const rating = before.get(id)?.rating ?? 0
      return [id, { ...d, ratingAfter: Math.max(RATING_FLOOR, rating + d.delta) }]
    }),
  )
}

/** Secondes restantes d'une ronde : en pause, le temps restant est figé ; jamais négatif. */
export function roundRemainingSeconds(
  round: { endsAt: Date | string | null; pausedRemainingSec: number | null },
  now = new Date(),
) {
  if (round.pausedRemainingSec !== null) return round.pausedRemainingSec
  if (!round.endsAt) return null
  return Math.max(0, Math.round((new Date(round.endsAt).getTime() - now.getTime()) / 1000))
}

/** Score saisi par l'orga (« 2-1 », « Nul ») vers le résultat d'une table. */
export function scoreToResult(score: string) {
  if (score === 'Nul') return { winsA: 0, winsB: 0, draws: 1 }
  const [a, b] = score.split('-').map(Number)
  if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(`Score invalide : ${score}`)
  return { winsA: a as number, winsB: b as number, draws: 0 }
}

/** Résultat d'une table vers le score affiché (« 2-1 », « Nul ») ; null tant qu'il n'est pas saisi. */
export function resultScore(match: { winsA: number | null; winsB: number | null; draws: number }) {
  if (match.winsA === null || match.winsB === null) return null
  if (match.winsA === 0 && match.winsB === 0) return 'Nul'
  return `${match.winsA}-${match.winsB}`
}
