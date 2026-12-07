import { seededShuffle } from './tournament'

// Pods Commander (LKO-66) : tables de 4 (3 si nécessaire, jamais 5), points par place, on évite de
// recroiser les mêmes joueurs, sièges tirés au sort à chaque ronde. Pur et déterministe (graine).

/** Points par place : 1er, 2e, 3e, 4e. Une partie nulle (personne ne gagne) donne 1 point à chacun. */
export const POD_PLACE_POINTS = [4, 2, 1, 0] as const
export const POD_DRAW_POINTS = 1

export type PodPlayer = { id: string; dropped?: boolean }

/** Pod joué : sièges dans l'ordre de jeu, place de chacun (1 = vainqueur) ou partie nulle. */
export type PodResult = {
  round: number
  seats: string[]
  /** Place par siège, même ordre que `seats` ; null tant que la table n'a pas rendu son résultat. */
  places: number[] | null
  draw: boolean
}

export type PodPairing = { table: number; seats: string[] }

export type PodStanding = {
  id: string
  rank: number
  points: number
  /** Parties gagnées (1re place) */
  wins: number
  /** Parties jouées non gagnées, hors nulles */
  losses: number
  draws: number
  /** Points moyens des adversaires croisés, ramenés à 0-1 (départage) */
  opponents: number
  dropped: boolean
}

/** Tailles de tables : 4 autant que possible, 3 pour compléter ; 5 joueurs → 3 et 2, 2 → un duel. */
export function podSizes(n: number): number[] {
  if (n < 2) return []
  if (n === 2) return [2]
  if (n === 5) return [3, 2]
  const tables = Math.ceil(n / 4)
  const threes = tables * 4 - n
  return [...Array(tables - threes).fill(4), ...Array(threes).fill(3)]
}

const pointsFor = (pod: PodResult, seat: number) => {
  if (pod.draw) return POD_DRAW_POINTS
  const place = pod.places?.[seat]
  return place ? (POD_PLACE_POINTS[place - 1] ?? 0) : 0
}

const played = (pod: PodResult) => pod.draw || pod.places !== null

/** Classement des pods : points, puis force des adversaires croisés, puis victoires. */
export function podStandings(players: PodPlayer[], pods: PodResult[]): PodStanding[] {
  const rows = new Map(
    players.map((p) => [
      p.id,
      { points: 0, wins: 0, losses: 0, draws: 0, games: 0, met: [] as string[] },
    ]),
  )
  for (const pod of pods.filter(played)) {
    pod.seats.forEach((id, seat) => {
      const row = rows.get(id)
      if (!row) return
      row.points += pointsFor(pod, seat)
      row.games += 1
      if (pod.draw) row.draws += 1
      else if (pod.places?.[seat] === 1) row.wins += 1
      else row.losses += 1
      row.met.push(...pod.seats.filter((other) => other !== id))
    })
  }
  const max = POD_PLACE_POINTS[0]
  const strength = (id: string) => {
    const r = rows.get(id)
    return r?.games ? r.points / (r.games * max) : 0
  }
  const list = players.map((p) => {
    const r = rows.get(p.id) as NonNullable<ReturnType<typeof rows.get>>
    const opponents = r.met.length
      ? r.met.reduce((sum, id) => sum + strength(id), 0) / r.met.length
      : 0
    return {
      id: p.id,
      rank: 0,
      points: r.points,
      wins: r.wins,
      losses: r.losses,
      draws: r.draws,
      opponents,
      dropped: !!p.dropped,
    }
  })
  list.sort(
    (x, y) =>
      y.points - x.points ||
      y.opponents - x.opponents ||
      y.wins - x.wins ||
      x.id.localeCompare(y.id),
  )
  return list.map((row, i) => ({ ...row, rank: i + 1 }))
}

/** Nombre de paires de joueurs d'une même table qui se sont déjà croisées. */
function repeats(table: string[], met: Set<string>) {
  let n = 0
  for (let i = 0; i < table.length; i++)
    for (let j = i + 1; j < table.length; j++) if (met.has(`${table[i]}|${table[j]}`)) n++
  return n
}

/**
 * Tables de la ronde `round`. Ronde 1 : tirage (graine). Ensuite : par points, puis échanges entre
 * tables voisines tant qu'ils réduisent les rencontres déjà vues. Les sièges sont tirés au sort.
 */
export function pairPods(
  players: PodPlayer[],
  pods: PodResult[],
  round: number,
  seed: string,
): PodPairing[] {
  const active = players.filter((p) => !p.dropped).map((p) => p.id)
  const mixed = seededShuffle(active, `${seed}:${round}`)
  const points = new Map(podStandings(players, pods).map((s) => [s.id, s.points]))
  const order =
    round === 1 ? mixed : mixed.sort((x, y) => (points.get(y) ?? 0) - (points.get(x) ?? 0))

  const tables: string[][] = []
  let cursor = 0
  for (const size of podSizes(order.length)) {
    tables.push(order.slice(cursor, cursor + size))
    cursor += size
  }

  const met = new Set<string>()
  for (const pod of pods)
    for (const a of pod.seats) for (const b of pod.seats) if (a !== b) met.add(`${a}|${b}`)

  // Échanges entre deux tables voisines : on garde ceux qui font baisser les rencontres répétées
  let improved = true
  for (let pass = 0; improved && pass < 20; pass++) {
    improved = false
    for (let t = 0; t + 1 < tables.length; t++) {
      const x = tables[t] as string[]
      const y = tables[t + 1] as string[]
      for (let i = 0; i < x.length; i++) {
        for (let j = 0; j < y.length; j++) {
          const before = repeats(x, met) + repeats(y, met)
          const nx = x.map((id, k) => (k === i ? (y[j] as string) : id))
          const ny = y.map((id, k) => (k === j ? (x[i] as string) : id))
          if (repeats(nx, met) + repeats(ny, met) < before) {
            tables[t] = nx
            tables[t + 1] = ny
            improved = true
            break
          }
        }
        if (improved) break
      }
    }
  }

  return tables.map((seats, i) => ({
    table: i + 1,
    seats: seededShuffle(seats, `${seed}:${round}:seats:${i}`),
  }))
}

/** Places valides pour une table : une par siège, de 1 à la taille de la table, ex æquo permis. */
export function podPlacesError(seats: number, places: number[]) {
  if (places.length !== seats) return 'Donne une place à chaque joueur de la table'
  if (places.some((p) => !Number.isInteger(p) || p < 1 || p > seats))
    return `Les places vont de 1 à ${seats}`
  if (!places.includes(1)) return 'Il faut un vainqueur (1re place) ou une partie nulle'
  return null
}
