import {
  type BracketMatch,
  bracketChampion,
  bracketRounds,
  finalOrder,
  type PodResult,
  recommendedRounds,
  type Standing,
  type TournamentMatchResult,
  type TournamentPlayerState,
} from '@lucko/shared'

// Règles du déroulé d'un tournoi (LKO-65, 67), pures : l'orga peut-il passer à l'étape suivante ?

type Phase = 'SWISS' | 'ELIMINATION' | 'PODS'
type Structure = Phase

type Match = {
  table?: number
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

/** Rondes suisses à jouer : celles prévues par l'orga, sinon le nombre conseillé. */
export const swissRounds = (planned: number | null, players: number) =>
  planned ?? Math.max(1, recommendedRounds(players))

/** Pods Commander : 3 rondes par défaut. */
export const POD_ROUNDS_DEFAULT = 3

/** Rondes du tournoi entier : suisse (+ top 4 / top 8), élimination directe, ou pods. */
export function roundsTotal(
  t: { structure: Structure; roundsPlanned: number | null; topCut: number },
  players: number,
) {
  if (t.structure === 'ELIMINATION') return bracketRounds(players)
  if (t.structure === 'PODS') return t.roundsPlanned ?? POD_ROUNDS_DEFAULT
  return swissRounds(t.roundsPlanned, players) + (t.topCut ? bracketRounds(t.topCut) : 0)
}

/** Nom d'une ronde : « Ronde 3 », ou en élimination « Quarts de finale », « Demi-finales », « Finale ». */
export function roundName(phase: Phase, number: number, tables: number) {
  if (phase !== 'ELIMINATION') return `Ronde ${number}`
  if (tables <= 1) return 'Finale'
  if (tables === 2) return 'Demi-finales'
  if (tables <= 4) return 'Quarts de finale'
  return `Top ${tables * 2}`
}

/** Matchs validés, au format du moteur ; un bye compte toujours (victoire 2-0). */
export const engineMatches = (
  rounds: { number: number; phase?: Phase; matches: Match[] }[],
  phases: Phase[] = ['SWISS', 'ELIMINATION'],
) =>
  rounds
    .filter((round) => phases.includes(round.phase ?? 'SWISS'))
    .flatMap((round) =>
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

/** Matchs d'une ronde d'élimination, au format du bracket. */
export const bracketOf = (matches: Match[]): BracketMatch[] =>
  matches.map((m, i) => ({
    table: m.table ?? i + 1,
    a: m.playerAId,
    b: m.playerBId,
    winsA: m.playerBId === null ? 2 : m.validatedAt ? m.winsA : null,
    winsB: m.playerBId === null ? 0 : m.validatedAt ? m.winsB : null,
  }))

type Pod = {
  draw: boolean
  validatedAt: Date | null
  seats: { userId: string; seat: number; place: number | null }[]
}

/** Pods des rondes Commander, au format du moteur ; un pod non validé ne compte pas. */
export const podResults = (rounds: { number: number; phase?: Phase; pods?: Pod[] }[]) =>
  rounds
    .filter((round) => round.phase === 'PODS')
    .flatMap((round) =>
      (round.pods ?? []).map((pod): PodResult => {
        const seats = [...pod.seats].sort((x, y) => x.seat - y.seat)
        return {
          round: round.number,
          seats: seats.map((s) => s.userId),
          places: pod.validatedAt && !pod.draw ? seats.map((s) => s.place ?? seats.length) : null,
          draw: !!pod.validatedAt && pod.draw,
        }
      }),
    )

/** Tables d'une ronde encore sans résultat validé (les byes sont validés d'office). */
export const pendingTables = (matches: Match[], pods: { validatedAt: Date | null }[] = []) =>
  matches.filter((m) => m.playerBId !== null && !m.validatedAt).length +
  pods.filter((p) => !p.validatedAt).length

export const pendingMessage = (pending: number) =>
  `${pending} table${pending > 1 ? 's attendent leur' : ' attend son'} résultat`

/** Ce que fait « ronde suivante » : nouvelle ronde suisse, coupure (top 8), tour de bracket, pods. */
export type NextStep = 'SWISS' | 'CUT' | 'BRACKET' | 'PODS'

/** Étape suivante, ou un message si l'orga doit plutôt clôturer (ou finir de saisir). */
export function nextStep(
  t: { structure: Structure; roundsPlanned: number | null; topCut: number },
  current: { number: number; phase: Phase; matches: Match[]; pods?: Pod[] },
  players: number,
): NextStep | string {
  const pending = pendingTables(current.matches, current.pods)
  if (pending) return pendingMessage(pending)
  const last = 'C’était la dernière ronde : clôture le tournoi'
  if (current.phase === 'ELIMINATION') {
    return bracketChampion(bracketOf(current.matches))
      ? 'Le bracket est fini : clôture le tournoi'
      : 'BRACKET'
  }
  if (current.phase === 'PODS')
    return current.number < (t.roundsPlanned ?? POD_ROUNDS_DEFAULT) ? 'PODS' : last
  if (current.number < swissRounds(t.roundsPlanned, players)) return 'SWISS'
  return t.topCut ? 'CUT' : last
}

/** Clôturer : tous les résultats saisis, et pas de bracket entamé sans vainqueur. */
export function closeError(current: { phase: Phase; matches: Match[]; pods?: Pod[] }) {
  const pending = pendingTables(current.matches, current.pods)
  if (pending) return pendingMessage(pending)
  if (current.phase === 'ELIMINATION' && !bracketChampion(bracketOf(current.matches)))
    return 'Le bracket n’est pas fini : joue la ronde suivante jusqu’à la finale'
  return null
}

/** Un résultat en manches est cohérent ; en élimination, il faut un vainqueur. */
export function resultError(
  r: { winsA: number; winsB: number; draws: number },
  phase: Phase = 'SWISS',
) {
  if (r.winsA + r.winsB + r.draws > 5) return 'Pas plus de 5 manches par match'
  if (phase === 'ELIMINATION' && r.winsA === r.winsB)
    return 'Pas de match nul en élimination directe : il faut un vainqueur'
  return null
}

/**
 * Score déclaré par un joueur (LKO-67). Premier à déclarer : en attente de l'adversaire. Si l'adversaire
 * avait déjà déclaré : même score → validé, score différent → litige pour l'orga.
 */
export function reportOutcome(
  match: {
    reportedById: string | null
    reportWinsA: number | null
    reportWinsB: number | null
    reportDraws: number | null
  },
  reporterId: string,
  result: { winsA: number; winsB: number; draws: number },
  now: Date,
) {
  const other = match.reportedById && match.reportedById !== reporterId
  if (!other)
    return {
      reportedById: reporterId,
      reportWinsA: result.winsA,
      reportWinsB: result.winsB,
      reportDraws: result.draws,
      reportedAt: now,
      disputedAt: null,
    }
  const same =
    match.reportWinsA === result.winsA &&
    match.reportWinsB === result.winsB &&
    match.reportDraws === result.draws
  return same ? { ...result, validatedAt: now, disputedAt: null } : { disputedAt: now }
}

/** Libellé de coupure d'un joueur éliminé : perdant de la finale, des demies, des quarts… */
function cutLabels(bracket: BracketMatch[][]) {
  const labels = new Map<string, string>()
  bracket.forEach((round) => {
    const size = round.length * 2
    for (const m of round) {
      const winner =
        m.b === null
          ? m.a
          : m.winsA === null || m.winsB === null
            ? null
            : m.winsA > m.winsB
              ? m.a
              : m.b
      if (!winner || !m.b) continue
      labels.set(winner === m.a ? m.b : m.a, size === 2 ? 'Finale' : `Top ${size}`)
    }
  })
  const last = bracket.at(-1)
  const champion = last ? bracketChampion(last) : null
  if (champion) labels.set(champion, 'Vainqueur')
  return labels
}

/**
 * Classement affiché : celui du suisse (ou des matchs joués), puis, une fois le bracket fini, l'ordre
 * du bracket en tête (vainqueur, finaliste, demies, quarts). `seedOrder` : ordre de départ du bracket.
 */
export function withBracket<S extends Standing>(
  table: S[],
  bracket: BracketMatch[][],
  seedOrder?: string[],
) {
  const labels = cutLabels(bracket)
  const rows = table.map((s) => ({ ...s, cut: labels.get(s.id) ?? null }))
  const last = bracket.at(-1)
  if (!last || !bracketChampion(last)) return rows
  const order = finalOrder(seedOrder ?? table.map((s) => s.id), bracket)
  const byId = new Map(rows.map((r) => [r.id, r]))
  return order
    .map((id) => byId.get(id))
    .filter((r): r is (typeof rows)[number] => !!r)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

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
