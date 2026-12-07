import {
  recommendedRounds,
  type TournamentMatchResult,
  type TournamentPlayerState,
} from '@lucko/shared'

// Règles du déroulé d'un tournoi (LKO-65, 67), pures : l'orga peut-il passer à l'étape suivante ?

type Match = {
  playerAId: string
  playerBId: string | null
  winsA: number | null
  winsB: number | null
  draws: number
  validatedAt: Date | null
}

/** Joueurs du tournoi : inscrits pointés au check-in ; ceux qui ont abandonné restent classés. */
export const tournamentPlayers = (
  registrations: { userId: string; checkedInAt: Date | null; droppedAt: Date | null }[],
): TournamentPlayerState[] =>
  registrations
    .filter((r) => r.checkedInAt)
    .map((r) => ({ id: r.userId, dropped: r.droppedAt !== null }))

/** Rondes à jouer : celles prévues par l'orga, sinon le nombre conseillé. */
export const roundsTotal = (planned: number | null, players: number) =>
  planned ?? Math.max(1, recommendedRounds(players))

/** Matchs validés, au format du moteur ; un bye compte toujours (victoire 2-0). */
export const engineMatches = (rounds: { number: number; matches: Match[] }[]) =>
  rounds.flatMap((round) =>
    round.matches
      .filter((m) => m.playerBId === null || m.validatedAt)
      .map(
        (m): TournamentMatchResult => ({
          round: round.number,
          a: m.playerAId,
          b: m.playerBId,
          winsA: m.playerBId === null ? 2 : (m.winsA ?? 0),
          winsB: m.winsB ?? 0,
          draws: m.draws,
        }),
      ),
  )

/** Démarrer : au moins 2 joueurs pointés ; decklist de chacun si elle est exigée. */
export function startError(
  players: { checkedInAt: Date | null; decklist: string | null }[],
  decklistRequired: boolean,
) {
  const present = players.filter((p) => p.checkedInAt)
  if (present.length < 2) return 'Pointe au moins deux joueurs au check-in pour lancer le tournoi'
  const missing = present.filter((p) => !p.decklist?.trim()).length
  if (decklistRequired && missing)
    return `${missing} joueur${missing > 1 ? 's pointés n’ont' : ' pointé n’a'} pas encore de decklist`
  return null
}

/** Tables d'une ronde encore sans résultat validé (les byes sont validés d'office). */
export const pendingTables = (matches: Match[]) =>
  matches.filter((m) => m.playerBId !== null && !m.validatedAt).length

/** Passer à la ronde suivante : tous les résultats validés, et il reste une ronde à jouer. */
export function nextRoundError(current: { number: number; matches: Match[] }, total: number) {
  const pending = pendingTables(current.matches)
  if (pending) return `${pending} table${pending > 1 ? 's attendent leur' : ' attend son'} résultat`
  if (current.number >= total) return 'C’était la dernière ronde : clôture le tournoi'
  return null
}

/** Un résultat en manches est cohérent : pas plus de 3 manches gagnées chacun, 5 au total. */
export const resultError = (r: { winsA: number; winsB: number; draws: number }) =>
  r.winsA + r.winsB + r.draws > 5 ? 'Pas plus de 5 manches par match' : null

/** Temps restant du minuteur après une action de l'orga. */
export function timerAfter(
  round: { endsAt: Date | null; pausedRemainingSec: number | null },
  action: 'pause' | 'resume' | 'add' | 'restart',
  roundMinutes: number,
  now: Date,
  minutes = 5,
) {
  const remaining =
    round.pausedRemainingSec ??
    (round.endsAt ? Math.max(0, Math.round((round.endsAt.getTime() - now.getTime()) / 1000)) : 0)
  const running = (sec: number) => ({
    endsAt: new Date(now.getTime() + sec * 1000),
    pausedRemainingSec: null,
  })
  switch (action) {
    case 'pause':
      return { endsAt: null, pausedRemainingSec: remaining }
    case 'resume':
      return running(remaining)
    case 'restart':
      return running(roundMinutes * 60)
    case 'add': {
      const sec = Math.max(0, remaining + minutes * 60)
      return round.pausedRemainingSec !== null
        ? { endsAt: null, pausedRemainingSec: sec }
        : running(sec)
    }
  }
}
