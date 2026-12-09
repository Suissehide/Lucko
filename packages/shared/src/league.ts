// Ligues maison (LKO-70) : cumul de points sur plusieurs tournois d'un lieu, barème configurable et
// option « N meilleures soirées ». Pur : l'API lui passe les classements finaux des tournois clôturés.

export type LeagueScoring = {
  /** Points pour avoir joué la soirée */
  participation: number
  /** Points par match (ou pod) gagné */
  win: number
  /** Points selon la place finale : index 0 = 1er */
  places: number[]
  /** Ne garder que les N meilleures soirées ; null = toutes */
  bestOf: number | null
}

export const DEFAULT_LEAGUE_SCORING: LeagueScoring = {
  participation: 1,
  win: 1,
  places: [8, 5, 3, 2],
  bestOf: null,
}

/** Classement final d'un tournoi de la ligue : place et victoires de chaque joueur. */
export type LeagueEventResult = {
  eventId: string
  startsAt: string
  players: { id: string; rank: number; wins: number }[]
}

export type LeagueStanding = {
  id: string
  rank: number
  points: number
  /** Soirées jouées (toutes, même hors des N meilleures) */
  events: number
  wins: number
  /** Points de chaque soirée, dans l'ordre des dates ; `counted` : retenue dans le total */
  history: { eventId: string; points: number; counted: boolean }[]
}

export const leagueEventPoints = (scoring: LeagueScoring, player: { rank: number; wins: number }) =>
  scoring.participation + scoring.win * player.wins + (scoring.places[player.rank - 1] ?? 0)

/** Classement de la ligue : total des points retenus, puis victoires, puis soirées jouées. */
export function leagueStandings(
  results: LeagueEventResult[],
  scoring: LeagueScoring,
): LeagueStanding[] {
  const events = [...results].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const rows = new Map<string, Omit<LeagueStanding, 'rank' | 'points'>>()
  for (const event of events) {
    for (const p of event.players) {
      const row = rows.get(p.id) ?? { id: p.id, events: 0, wins: 0, history: [] }
      row.events += 1
      row.wins += p.wins
      row.history.push({
        eventId: event.eventId,
        points: leagueEventPoints(scoring, p),
        counted: true,
      })
      rows.set(p.id, row)
    }
  }
  const list = [...rows.values()].map((row) => {
    let history = row.history
    if (scoring.bestOf !== null && history.length > scoring.bestOf) {
      // Les N meilleures soirées ; à égalité, la plus ancienne
      const kept = new Set(
        history
          .map((h, i) => ({ ...h, i }))
          .sort((x, y) => y.points - x.points || x.i - y.i)
          .slice(0, scoring.bestOf)
          .map((h) => h.i),
      )
      history = history.map((h, i) => ({ ...h, counted: kept.has(i) }))
    }
    const points = history.filter((h) => h.counted).reduce((sum, h) => sum + h.points, 0)
    return { ...row, history, points }
  })
  list.sort(
    (x, y) =>
      y.points - x.points || y.wins - x.wins || y.events - x.events || x.id.localeCompare(y.id),
  )
  return list.map((row, i) => ({ ...row, rank: i + 1 }))
}
