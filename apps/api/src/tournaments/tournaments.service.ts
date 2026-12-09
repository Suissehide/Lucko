import { randomBytes } from 'node:crypto'
import {
  firstBracketRound,
  nextBracketRound,
  type Pairing,
  type PodResultInput,
  pairPods,
  pairSwissRound,
  podPlacesError,
  podStandings,
  type RoundTimerInput,
  ratingReliability,
  seededShuffle,
  standings,
  type TournamentPenaltyInput,
  type TournamentPlayerState,
  type TournamentPlayerUpdateInput,
  type TournamentReportInput,
  type TournamentResultInput,
  type TournamentSettingsInput,
  tournamentRatingDeltas,
} from '@lucko/shared'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { CheckinService } from '../checkin/checkin.service'
import type { Prisma, User } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  bracketOf,
  closeError,
  engineMatches,
  type NextStep,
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

type Tx = Prisma.TransactionClient

const pseudoOf = (user: { pseudo: string | null }) => user.pseudo ?? 'Joueur'
const userRef = { select: { id: true, pseudo: true } } as const

const include = {
  event: {
    select: {
      id: true,
      title: true,
      type: true,
      startsAt: true,
      capacity: true,
      venue: { select: { id: true, name: true } },
      games: {
        select: {
          name: true,
          kind: true,
          formats: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
        },
      },
      registrations: {
        where: { status: { in: ['REGISTERED', 'WAITLISTED'] } },
        orderBy: { createdAt: 'asc' },
        include: { user: userRef },
      },
    },
  },
  format: { select: { name: true, game: { select: { name: true } } } },
  league: { select: { id: true, name: true } },
  penalties: { orderBy: { createdAt: 'asc' }, include: { user: userRef } },
  rounds: {
    orderBy: { number: 'asc' },
    include: {
      matches: {
        orderBy: { table: 'asc' },
        include: { playerA: userRef, playerB: userRef },
      },
      pods: {
        orderBy: { table: 'asc' },
        include: { seats: { orderBy: { seat: 'asc' }, include: { user: userRef } } },
      },
    },
  },
} satisfies Prisma.TournamentInclude

type Loaded = Prisma.TournamentGetPayload<{ include: typeof include }>

const newToken = () => randomBytes(18).toString('base64url')

/**
 * Déroulé d'un tournoi (LKO-65 à 69) : un événement de type Tournoi, ses inscrits pointés au check-in,
 * des rondes suisses appariées par le moteur de @lucko/shared, les résultats validés par l'orga, puis la
 * clôture qui fige le classement et met à jour les LK (×1,5) d'un tournoi classé.
 */
@Injectable()
export class TournamentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly checkin: CheckinService,
  ) {}

  // * LECTURE

  /** Tournoi d'un événement de type Tournoi, créé à la première ouverture par l'orga. */
  private async load(eventId: string, venueId?: string): Promise<Loaded> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { venueId: true, type: true, games: { select: { kind: true } } },
    })
    if (!event || (venueId && event.venueId !== venueId))
      throw new NotFoundException('Tournoi introuvable')
    if (event.type !== 'TOURNAMENT')
      throw new BadRequestException('Cet événement n’est pas un tournoi')
    // Jeux de société : jamais de LK (LKO-69)
    const boardGame = event.games.length > 0 && event.games.every((g) => g.kind === 'BOARD_GAME')
    return this.prisma.tournament.upsert({
      where: { eventId },
      create: { eventId, seed: newToken(), tvToken: newToken(), ranked: !boardGame },
      update: {},
      include,
    })
  }

  private common(t: Loaded) {
    const regs = t.event.registrations
    const players = tournamentPlayers(regs.filter((r) => r.status === 'REGISTERED'))
    const pseudo = new Map(regs.map((r) => [r.userId, pseudoOf(r.user)]))
    const last = t.rounds.at(-1)
    return {
      eventId: t.eventId,
      title: t.event.title,
      startsAt: t.event.startsAt,
      venue: t.event.venue,
      status: t.status,
      structure: t.structure,
      topCut: t.topCut,
      league: t.league,
      format: t.format ? `${t.format.game.name} · ${t.format.name}` : null,
      ranked: t.ranked,
      prizes: t.prizes,
      roundMinutes: t.roundMinutes,
      roundsTotal: roundsTotal(t, players.length),
      currentRound: last ? this.round(last) : null,
      // Avant la première ronde, personne n'a de point : pas de classement à montrer
      standings: t.rounds.length
        ? this.table(t, players).map((s) => ({ ...s, pseudo: pseudo.get(s.id) ?? 'Joueur' }))
        : [],
    }
  }

  /** Ordre de départ d'un bracket d'élimination directe : tirage reproductible. */
  private seedOrder(t: Loaded, players: TournamentPlayerState[]) {
    return seededShuffle(players.map((p) => p.id).sort(), `${t.seed}:bracket`)
  }

  /** Classement : suisse (+ bracket), élimination directe, ou points de pods. */
  private table(t: Loaded, players: TournamentPlayerState[]) {
    if (t.structure === 'PODS')
      return podStandings(players, podResults(t.rounds)).map((s) => {
        const played = s.wins + s.losses + s.draws
        return {
          id: s.id,
          rank: s.rank,
          points: s.points,
          wins: s.wins,
          losses: s.losses,
          draws: s.draws,
          omwp: s.opponents,
          gwp: played ? s.wins / played : 0,
          ogwp: 0,
          dropped: s.dropped,
          cut: null,
        }
      })
    const bracket = t.rounds
      .filter((r) => r.phase === 'ELIMINATION')
      .map((r) => bracketOf(r.matches))
    if (t.structure === 'ELIMINATION')
      return withBracket(
        standings(players, engineMatches(t.rounds, ['ELIMINATION'])),
        bracket,
        this.seedOrder(t, players),
      )
    return withBracket(standings(players, engineMatches(t.rounds, ['SWISS'])), bracket)
  }

  private round(round: Loaded['rounds'][number]) {
    return {
      number: round.number,
      phase: round.phase,
      label: roundName(
        round.phase,
        round.number,
        round.phase === 'PODS' ? round.pods.length : round.matches.length,
      ),
      endsAt: round.endsAt,
      pausedRemainingSec: round.pausedRemainingSec,
      finished: round.finishedAt !== null,
      matches: round.matches.map((m) => ({
        id: m.id,
        table: m.table,
        a: { id: m.playerA.id, pseudo: pseudoOf(m.playerA) },
        b: m.playerB ? { id: m.playerB.id, pseudo: pseudoOf(m.playerB) } : null,
        winsA: m.playerBId === null ? 2 : m.winsA,
        winsB: m.playerBId === null ? 0 : m.winsB,
        draws: m.draws,
        validated: m.playerBId === null || m.validatedAt !== null,
        report:
          m.reportedById && !m.validatedAt
            ? {
                byId: m.reportedById,
                winsA: m.reportWinsA ?? 0,
                winsB: m.reportWinsB ?? 0,
                draws: m.reportDraws ?? 0,
              }
            : null,
        disputed: m.disputedAt !== null && !m.validatedAt,
      })),
      pods: round.pods.map((pod) => ({
        id: pod.id,
        table: pod.table,
        seats: pod.seats.map((s) => ({ id: s.userId, pseudo: pseudoOf(s.user), place: s.place })),
        draw: pod.draw,
        validated: pod.validatedAt !== null,
      })),
    }
  }

  /** Vue de l'orga : réglages, joueurs (check-in, payé, decklist), toutes les rondes, classement. */
  async orga(venueId: string, eventId: string) {
    const t = await this.load(eventId, venueId)
    return {
      ...this.common(t),
      formatId: t.formatId,
      roundsPlanned: t.roundsPlanned,
      decklistRequired: t.decklistRequired,
      capacity: t.event.capacity,
      tvToken: t.tvToken,
      formats: t.event.games.flatMap((g) =>
        g.formats.map((f) => ({ id: f.id, label: `${g.name} · ${f.name}` })),
      ),
      players: t.event.registrations.map((r) => ({
        id: r.userId,
        pseudo: pseudoOf(r.user),
        status: r.status as 'REGISTERED' | 'WAITLISTED',
        checkedIn: r.checkedInAt !== null,
        paid: r.paid,
        decklist: r.decklist,
        dropped: r.droppedAt !== null,
      })),
      rounds: t.rounds.map((r) => this.round(r)),
      leagues: await this.prisma.league.findMany({
        where: { venueId, finishedAt: null },
        select: { id: true, name: true },
        orderBy: { startsOn: 'desc' },
      }),
      penalties: t.penalties.map((p) => ({
        id: p.id,
        userId: p.userId,
        pseudo: pseudoOf(p.user),
        round: p.round,
        kind: p.kind,
        reason: p.reason,
        createdAt: p.createdAt,
      })),
    }
  }

  /** Vue d'un joueur (ou d'un visiteur) : ronde en cours, ma table, classement. */
  async player(eventId: string, user?: User) {
    const t = await this.load(eventId)
    const view = this.common(t)
    const mine = user
      ? t.event.registrations.find((r) => r.userId === user.id && r.status === 'REGISTERED')
      : undefined
    return {
      ...view,
      decklistRequired: t.decklistRequired,
      me: mine
        ? {
            checkedIn: mine.checkedInAt !== null,
            decklist: mine.decklist,
            dropped: mine.droppedAt !== null,
            match:
              view.currentRound?.matches.find(
                (m) => m.a.id === mine.userId || m.b?.id === mine.userId,
              ) ?? null,
            pod:
              view.currentRound?.pods.find((p) => p.seats.some((s) => s.id === mine.userId)) ??
              null,
            penalties: t.penalties
              .filter((p) => p.userId === mine.userId)
              .map((p) => ({ kind: p.kind, reason: p.reason, round: p.round })),
          }
        : null,
    }
  }

  /** Écran TV du lieu (LKO-68), par son lien secret : pseudos seulement. */
  async tv(token: string) {
    const found = await this.prisma.tournament.findUnique({
      where: { tvToken: token },
      select: { eventId: true },
    })
    if (!found) throw new NotFoundException('Lien d’écran TV inconnu ou remplacé')
    return this.common(await this.load(found.eventId))
  }

  // * PRÉPARATION

  async updateSettings(venueId: string, eventId: string, input: TournamentSettingsInput) {
    const t = await this.load(eventId, venueId)
    const { prizes, ...rest } = input
    // Lots et ligue restent modifiables jusqu'à la fin
    const locked = Object.keys(rest).filter((k) => k !== 'leagueId')
    if (t.status !== 'SETUP' && locked.length)
      throw new ConflictException(
        'Le tournoi a commencé : seuls les lots et la ligue sont encore modifiables',
      )
    if (
      input.formatId &&
      !t.event.games.some((g) => g.formats.some((f) => f.id === input.formatId))
    )
      throw new BadRequestException('Ce format ne correspond pas aux jeux du tournoi')
    const boardGame =
      t.event.games.length > 0 && t.event.games.every((g) => g.kind === 'BOARD_GAME')
    if (input.ranked && boardGame)
      throw new BadRequestException('Un tournoi de jeux de société ne fait pas bouger les LK')
    const structure = input.structure ?? t.structure
    // Les pods Commander ne font pas bouger les LK (parties à plusieurs)
    if (input.ranked && structure === 'PODS')
      throw new BadRequestException('Les pods Commander ne comptent pas pour les LK')
    if (input.leagueId) {
      const league = await this.prisma.league.findUnique({ where: { id: input.leagueId } })
      if (!league || league.venueId !== t.event.venue.id)
        throw new BadRequestException('Cette ligue n’est pas celle du lieu')
      if (league.finishedAt) throw new ConflictException('Cette ligue est terminée')
    }
    const { leagueId, ...settings } = rest
    await this.prisma.tournament.update({
      where: { eventId },
      data: {
        ...settings,
        ...(prizes === undefined ? {} : { prizes }),
        ...(leagueId === undefined ? {} : { leagueId }),
        ...(input.structure === 'PODS' ? { ranked: false, topCut: 0 } : {}),
        ...(input.structure === 'ELIMINATION' ? { topCut: 0 } : {}),
      },
    })
    return this.changed(venueId, eventId)
  }

  /** Check-in et « payé sur place », joueur par joueur. Le check-in se fait avant la première ronde. */
  async updatePlayer(
    venueId: string,
    eventId: string,
    userId: string,
    input: TournamentPlayerUpdateInput,
  ) {
    const t = await this.load(eventId, venueId)
    const reg = t.event.registrations.find((r) => r.userId === userId)
    if (!reg) throw new NotFoundException('Ce joueur n’est pas inscrit')
    if (input.checkedIn !== undefined) {
      if (t.status !== 'SETUP')
        throw new ConflictException('Le tournoi a commencé : le check-in est fermé')
      if (reg.status !== 'REGISTERED')
        throw new ConflictException('Ce joueur est en liste d’attente')
    }
    await this.prisma.eventRegistration.update({
      where: { eventId_userId: { eventId, userId } },
      data: {
        ...(input.paid === undefined ? {} : { paid: input.paid }),
        ...(input.checkedIn === undefined
          ? {}
          : { checkedInAt: input.checkedIn ? new Date() : null }),
      },
    })
    return this.changed(venueId, eventId)
  }

  /**
   * Check-in en scannant le QR Lucko du joueur, ou avec son code à 6 chiffres (même jeton que le
   * comptoir, sans compter de venue).
   */
  async qrCheckIn(venueId: string, eventId: string, token: string) {
    const { userId } = this.checkin.verify(token.trim().replace(/\s/g, ''))
    return this.updatePlayer(venueId, eventId, userId, { checkedIn: true })
  }

  async regenerateTv(venueId: string, eventId: string) {
    await this.load(eventId, venueId)
    await this.prisma.tournament.update({ where: { eventId }, data: { tvToken: newToken() } })
    return this.orga(venueId, eventId)
  }

  // * DÉROULÉ

  /** Lance le tournoi : ronde 1 appariée, minuteur prêt (l'orga le déclenche quand les joueurs sont assis). */
  async start(venueId: string, eventId: string) {
    const t = await this.load(eventId, venueId)
    if (t.status !== 'SETUP') throw new ConflictException('Le tournoi a déjà commencé')
    const regs = t.event.registrations.filter((r) => r.status === 'REGISTERED')
    const error = startError(regs, t.decklistRequired)
    if (error) throw new ConflictException(error)
    await this.prisma.$transaction(async (tx) => {
      await tx.tournament.update({
        where: { eventId },
        data: { status: 'RUNNING', startedAt: new Date() },
      })
      await this.pairRound(
        tx,
        t,
        regs,
        1,
        t.structure === 'PODS' ? 'PODS' : t.structure === 'ELIMINATION' ? 'START' : 'SWISS',
      )
    })
    return this.changed(venueId, eventId)
  }

  /** Crée la ronde `number` selon l'étape : suisse, coupure (top 8), tour de bracket, pods. */
  private async pairRound(
    tx: Tx,
    t: Loaded,
    regs: Loaded['event']['registrations'],
    number: number,
    step: NextStep | 'START',
  ) {
    const players = tournamentPlayers(regs)
    const timer = { tournamentId: t.eventId, number, pausedRemainingSec: t.roundMinutes * 60 }
    if (step === 'PODS') {
      const tables = pairPods(players, podResults(t.rounds), number, t.seed)
      await tx.tournamentRound.create({
        data: {
          ...timer,
          phase: 'PODS',
          pods: {
            create: tables.map((pod) => ({
              table: pod.table,
              seats: { create: pod.seats.map((userId, i) => ({ userId, seat: i + 1 })) },
            })),
          },
        },
      })
      return
    }
    let pairs: Pairing[]
    if (step === 'SWISS')
      pairs = pairSwissRound(players, engineMatches(t.rounds, ['SWISS']), number, t.seed)
    else if (step === 'CUT') {
      const top = this.table(t, players)
        .filter((s) => !s.dropped)
        .slice(0, t.topCut)
        .map((s) => s.id)
      if (top.length < 2) throw new ConflictException('Pas assez de joueurs pour la phase finale')
      pairs = firstBracketRound(top)
    } else if (step === 'START') {
      const active = new Set(players.filter((p) => !p.dropped).map((p) => p.id))
      pairs = firstBracketRound(this.seedOrder(t, players).filter((id) => active.has(id)))
    } else {
      const last = t.rounds.at(-1)
      if (!last) throw new ConflictException('Aucune ronde jouée')
      pairs = nextBracketRound(bracketOf(last.matches))
    }
    await tx.tournamentRound.create({
      data: {
        ...timer,
        phase: step === 'SWISS' ? 'SWISS' : 'ELIMINATION',
        matches: {
          create: pairs.map((p) => ({
            table: p.table,
            playerAId: p.a,
            playerBId: p.b,
            // Bye : victoire 2-0, validée d'office
            ...(p.b === null ? { winsA: 2, winsB: 0, validatedAt: new Date() } : {}),
          })),
        },
      },
    })
  }

  private current(t: Loaded) {
    const round = t.rounds.at(-1)
    if (t.status === 'FINISHED') throw new ConflictException('Le tournoi est terminé')
    if (t.status !== 'RUNNING' || !round || round.finishedAt)
      throw new ConflictException('Aucune ronde en cours')
    return round
  }

  async timer(venueId: string, eventId: string, { action, minutes }: RoundTimerInput) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    await this.prisma.tournamentRound.update({
      where: { id: round.id },
      data: timerAfter(round, action, t.roundMinutes, new Date(), minutes),
    })
    return this.changed(venueId, eventId)
  }

  /** Résultat d'une table de la ronde en cours, saisi ou corrigé par l'orga. */
  async setResult(venueId: string, eventId: string, matchId: string, input: TournamentResultInput) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    const match = round.matches.find((m) => m.id === matchId)
    if (!match) throw new NotFoundException('Table introuvable dans la ronde en cours')
    if (!match.playerBId) throw new ConflictException('Un bye n’a pas de résultat à saisir')
    const error = resultError(input, round.phase)
    if (error) throw new BadRequestException(error)
    await this.prisma.tournamentMatch.update({
      where: { id: matchId },
      data: { ...input, validatedAt: new Date(), disputedAt: null },
    })
    return this.changed(venueId, eventId)
  }

  /** Pod Commander : place de chaque siège (dans l'ordre des sièges), ou partie nulle. */
  async setPodResult(venueId: string, eventId: string, podId: string, input: PodResultInput) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    const pod = round.pods.find((p) => p.id === podId)
    if (!pod) throw new NotFoundException('Table introuvable dans la ronde en cours')
    if (!input.draw) {
      const error = podPlacesError(pod.seats.length, input.places ?? [])
      if (error) throw new BadRequestException(error)
    }
    await this.prisma.$transaction([
      ...pod.seats.map((seat, i) =>
        this.prisma.tournamentPodSeat.update({
          where: { podId_userId: { podId, userId: seat.userId } },
          data: { place: input.draw ? null : (input.places?.[i] ?? null) },
        }),
      ),
      this.prisma.tournamentPod.update({
        where: { id: podId },
        data: { draw: input.draw, validatedAt: new Date() },
      }),
    ])
    return this.changed(venueId, eventId)
  }

  /** Ma table dans la ronde en cours, pour déclarer ou confirmer un score. */
  private myMatch(t: Loaded, userId: string) {
    const round = this.current(t)
    const match = round.matches.find((m) => m.playerAId === userId || m.playerBId === userId)
    if (!match) throw new NotFoundException('Tu n’as pas de table dans cette ronde')
    if (!match.playerBId) throw new ConflictException('Tu as un bye : rien à déclarer')
    if (match.validatedAt) throw new ConflictException('Le résultat de ta table est déjà validé')
    return { round, match }
  }

  /**
   * Score déclaré par un joueur (LKO-67), de son point de vue. Validé dès que l'adversaire déclare le
   * même ; s'ils ne sont pas d'accord, la table passe en litige et l'orga tranche.
   */
  async report(eventId: string, user: User, input: TournamentReportInput) {
    const t = await this.load(eventId)
    const { round, match } = this.myMatch(t, user.id)
    const isA = match.playerAId === user.id
    const result = {
      winsA: isA ? input.mine : input.theirs,
      winsB: isA ? input.theirs : input.mine,
      draws: input.draws,
    }
    const error = resultError(result, round.phase)
    if (error) throw new BadRequestException(error)
    await this.prisma.tournamentMatch.update({
      where: { id: match.id },
      data: reportOutcome(match, user.id, result, new Date()),
    })
    this.realtime.changed({ type: 'event', id: eventId })
    return this.player(eventId, user)
  }

  /** L'adversaire confirme le score déclaré, ou le conteste (litige pour l'orga). */
  async confirm(eventId: string, user: User, agree: boolean) {
    const t = await this.load(eventId)
    const { match } = this.myMatch(t, user.id)
    if (!match.reportedById || match.reportedById === user.id)
      throw new ConflictException('Aucun score de ton adversaire à confirmer')
    await this.prisma.tournamentMatch.update({
      where: { id: match.id },
      data: agree
        ? {
            winsA: match.reportWinsA,
            winsB: match.reportWinsB,
            draws: match.reportDraws ?? 0,
            validatedAt: new Date(),
            disputedAt: null,
          }
        : { disputedAt: new Date() },
    })
    this.realtime.changed({ type: 'event', id: eventId })
    return this.player(eventId, user)
  }

  /**
   * Pénalité (LKO-67) donnée par l'orga. Perte du match : la table du joueur dans la ronde en cours
   * est perdue 0-2. Disqualification : le joueur n'est plus apparié (comme un drop).
   */
  async penalty(venueId: string, eventId: string, staff: User, input: TournamentPenaltyInput) {
    const t = await this.load(eventId, venueId)
    const reg = t.event.registrations.find((r) => r.userId === input.userId)
    if (reg?.status !== 'REGISTERED')
      throw new NotFoundException('Ce joueur n’est pas inscrit au tournoi')
    if (t.status === 'FINISHED') throw new ConflictException('Le tournoi est terminé')
    const round = t.status === 'RUNNING' ? t.rounds.at(-1) : undefined
    const now = new Date()
    await this.prisma.$transaction(async (tx) => {
      await tx.tournamentPenalty.create({
        data: {
          tournamentId: eventId,
          userId: input.userId,
          round: round?.number ?? null,
          kind: input.kind,
          reason: input.reason,
          givenById: staff.id,
        },
      })
      if (input.kind === 'DISQUALIFICATION' && !reg.droppedAt)
        await tx.eventRegistration.update({
          where: { eventId_userId: { eventId, userId: input.userId } },
          data: { droppedAt: now },
        })
      const match =
        input.kind === 'MATCH_LOSS' && round && !round.finishedAt
          ? round.matches.find(
              (m) => m.playerBId && (m.playerAId === input.userId || m.playerBId === input.userId),
            )
          : undefined
      if (match) {
        const isA = match.playerAId === input.userId
        await tx.tournamentMatch.update({
          where: { id: match.id },
          data: {
            winsA: isA ? 0 : 2,
            winsB: isA ? 2 : 0,
            draws: 0,
            validatedAt: now,
            disputedAt: null,
          },
        })
      }
    })
    return this.changed(venueId, eventId)
  }

  /**
   * Ronde suivante : tous les résultats validés. Selon l'étape : ronde suisse, coupure en top 4 / top 8,
   * tour suivant du bracket, ou nouvelle ronde de pods. Les joueurs qui ont abandonné ne jouent plus.
   */
  async nextRound(venueId: string, eventId: string) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    const regs = t.event.registrations.filter((r) => r.status === 'REGISTERED')
    const step = nextStep(t, round, tournamentPlayers(regs).length)
    if (!['SWISS', 'CUT', 'BRACKET', 'PODS'].includes(step)) throw new ConflictException(step)
    await this.prisma.$transaction(async (tx) => {
      await tx.tournamentRound.update({
        where: { id: round.id },
        data: { finishedAt: new Date(), endsAt: null, pausedRemainingSec: 0 },
      })
      await this.pairRound(tx, t, regs, round.number + 1, step as NextStep)
    })
    return this.changed(venueId, eventId)
  }

  /** Abandon (drop) : par l'orga ou le joueur ; il finit sa ronde, puis n'est plus apparié. */
  async drop(eventId: string, userId: string, venueId?: string) {
    const t = await this.load(eventId, venueId)
    const reg = t.event.registrations.find((r) => r.userId === userId)
    if (!reg?.checkedInAt) throw new ConflictException('Ce joueur ne participe pas au tournoi')
    if (t.status !== 'RUNNING') throw new ConflictException('Le tournoi n’est pas en cours')
    if (reg.droppedAt) return
    await this.prisma.eventRegistration.update({
      where: { eventId_userId: { eventId, userId } },
      data: { droppedAt: new Date() },
    })
    this.realtime.changed({ type: 'event', id: eventId })
  }

  async orgaDrop(venueId: string, eventId: string, userId: string) {
    await this.drop(eventId, userId, venueId)
    return this.orga(venueId, eventId)
  }

  /** Decklist du joueur, modifiable jusqu'au début du tournoi ; visible de l'orga seulement. */
  async setDecklist(eventId: string, user: User, decklist: string) {
    const t = await this.load(eventId)
    const reg = t.event.registrations.find((r) => r.userId === user.id)
    if (!reg) throw new ForbiddenException('Inscris-toi au tournoi pour envoyer ta decklist')
    if (t.status !== 'SETUP')
      throw new ConflictException('Le tournoi a commencé : la decklist est verrouillée')
    await this.prisma.eventRegistration.update({
      where: { eventId_userId: { eventId, userId: user.id } },
      data: { decklist: decklist || null },
    })
    return this.player(eventId, user)
  }

  /**
   * Clôture : classement figé ; tournoi classé avec un format → LK de chaque joueur, à partir de ses LK
   * d'avant tournoi, ×1,5, en une transaction (LKO-69). Les byes ne comptent pas.
   */
  async close(venueId: string, eventId: string) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    const error = closeError(round)
    if (error) throw new ConflictException(error)
    const regs = t.event.registrations.filter((r) => r.status === 'REGISTERED')
    const matches = engineMatches(t.rounds)
    const table = this.table(t, tournamentPlayers(regs))
    await this.prisma.$transaction(async (tx) => {
      const now = new Date()
      await tx.tournamentRound.update({
        where: { id: round.id },
        data: { finishedAt: now, endsAt: null, pausedRemainingSec: 0 },
      })
      await tx.tournament.update({
        where: { eventId },
        data: { status: 'FINISHED', finishedAt: now },
      })
      if (t.ranked && t.formatId && t.structure !== 'PODS')
        await this.applyRatings(tx, t.formatId, eventId, matches, table)
    })
    return this.changed(venueId, eventId)
  }

  private async applyRatings(
    tx: Tx,
    formatId: string,
    eventId: string,
    matches: ReturnType<typeof engineMatches>,
    table: { id: string; rank: number }[],
  ) {
    const ids = [...new Set(matches.filter((m) => m.b).flatMap((m) => [m.a, m.b as string]))]
    const profiles = await Promise.all(
      ids.map((userId) =>
        tx.playerGameProfile.upsert({
          where: { userId_formatId: { userId, formatId } },
          create: { userId, formatId },
          update: {},
          include: { history: { select: { opponentIds: true } } },
        }),
      ),
    )
    const before = new Map(profiles.map((p) => [p.userId, p]))
    const deltas = tournamentRatingDeltas(matches, before)
    const rank = new Map(table.map((s) => [s.id, s.rank]))
    for (const profile of profiles) {
      const d = deltas.get(profile.userId)
      if (!d) continue
      const rankedGames = profile.rankedGames + d.games
      const opponents = new Set([...profile.history.flatMap((h) => h.opponentIds), ...d.opponents])
      await tx.playerGameProfile.update({
        where: { id: profile.id },
        data: {
          rating: d.ratingAfter,
          rankedGames,
          reliabilityPct: ratingReliability(rankedGames, opponents.size),
          history: {
            create: {
              eventId,
              ratingBefore: profile.rating,
              ratingAfter: d.ratingAfter,
              place: rank.get(profile.userId) ?? 0,
              opponentIds: [...new Set(d.opponents)],
            },
          },
        },
      })
    }
  }

  /** Classements finaux des tournois clôturés d'une ligue (LKO-70) : place et victoires de chacun. */
  async finalResults(eventIds: string[]) {
    const out = []
    for (const eventId of eventIds) {
      const t = await this.load(eventId)
      if (t.status !== 'FINISHED') continue
      const players = tournamentPlayers(
        t.event.registrations.filter((r) => r.status === 'REGISTERED'),
      )
      // Victoires de toutes les phases : suisse et bracket
      const wins =
        t.structure === 'PODS'
          ? null
          : new Map(standings(players, engineMatches(t.rounds)).map((s) => [s.id, s.wins]))
      out.push({
        eventId,
        startsAt: t.event.startsAt.toISOString(),
        players: this.table(t, players).map((s) => ({
          id: s.id,
          rank: s.rank,
          wins: wins?.get(s.id) ?? s.wins,
        })),
      })
    }
    return out
  }

  /** Après chaque changement : les joueurs qui suivent l'événement rechargent, l'orga reçoit sa vue. */
  private changed(venueId: string, eventId: string) {
    this.realtime.changed({ type: 'event', id: eventId })
    return this.orga(venueId, eventId)
  }
}
