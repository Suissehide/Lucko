import { randomBytes } from 'node:crypto'
import {
  pairSwissRound,
  type RoundTimerInput,
  ratingReliability,
  standings,
  type TournamentPlayerUpdateInput,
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
import { qrKey, verifyQrToken } from '../checkin/qr.rules'
import { loadEnv } from '../config/env'
import type { Prisma, User } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  engineMatches,
  nextRoundError,
  pendingTables,
  resultError,
  roundsTotal,
  startError,
  timerAfter,
  tournamentPlayers,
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
  rounds: {
    orderBy: { number: 'asc' },
    include: {
      matches: {
        orderBy: { table: 'asc' },
        include: { playerA: userRef, playerB: userRef },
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
  private readonly qrKey = qrKey(loadEnv().BETTER_AUTH_SECRET)

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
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
    const table = standings(players, engineMatches(t.rounds))
    const last = t.rounds.at(-1)
    return {
      eventId: t.eventId,
      title: t.event.title,
      startsAt: t.event.startsAt,
      venue: t.event.venue,
      status: t.status,
      format: t.format ? `${t.format.game.name} · ${t.format.name}` : null,
      ranked: t.ranked,
      prizes: t.prizes,
      roundMinutes: t.roundMinutes,
      roundsTotal: roundsTotal(t.roundsPlanned, players.length),
      currentRound: last ? this.round(last) : null,
      // Avant la première ronde, personne n'a de point : pas de classement à montrer
      standings: t.rounds.length
        ? table.map((s) => ({ ...s, pseudo: pseudo.get(s.id) ?? 'Joueur' }))
        : [],
    }
  }

  private round(round: Loaded['rounds'][number]) {
    return {
      number: round.number,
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
    if (t.status !== 'SETUP' && Object.keys(rest).length)
      throw new ConflictException('Le tournoi a commencé : seuls les lots sont encore modifiables')
    if (
      input.formatId &&
      !t.event.games.some((g) => g.formats.some((f) => f.id === input.formatId))
    )
      throw new BadRequestException('Ce format ne correspond pas aux jeux du tournoi')
    const boardGame =
      t.event.games.length > 0 && t.event.games.every((g) => g.kind === 'BOARD_GAME')
    if (input.ranked && boardGame)
      throw new BadRequestException('Un tournoi de jeux de société ne fait pas bouger les LK')
    await this.prisma.tournament.update({
      where: { eventId },
      data: { ...rest, ...(prizes === undefined ? {} : { prizes }) },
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

  /** Check-in en scannant le QR Lucko du joueur (même jeton que le comptoir, sans consommer la venue). */
  async qrCheckIn(venueId: string, eventId: string, token: string) {
    const check = verifyQrToken(this.qrKey, token.trim())
    if ('refused' in check) throw new BadRequestException(check.refused)
    return this.updatePlayer(venueId, eventId, check.userId, { checkedIn: true })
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
      await this.pairRound(tx, t, regs, 1)
    })
    return this.changed(venueId, eventId)
  }

  private async pairRound(
    tx: Tx,
    t: Loaded,
    regs: Loaded['event']['registrations'],
    number: number,
  ) {
    const pairs = pairSwissRound(tournamentPlayers(regs), engineMatches(t.rounds), number, t.seed)
    await tx.tournamentRound.create({
      data: {
        tournamentId: t.eventId,
        number,
        pausedRemainingSec: t.roundMinutes * 60,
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
    const error = resultError(input)
    if (error) throw new BadRequestException(error)
    await this.prisma.tournamentMatch.update({
      where: { id: matchId },
      data: { ...input, validatedAt: new Date() },
    })
    return this.changed(venueId, eventId)
  }

  /** Ronde suivante : tous les résultats validés ; les joueurs qui ont abandonné ne sont plus appariés. */
  async nextRound(venueId: string, eventId: string) {
    const t = await this.load(eventId, venueId)
    const round = this.current(t)
    const regs = t.event.registrations.filter((r) => r.status === 'REGISTERED')
    const error = nextRoundError(
      round,
      roundsTotal(t.roundsPlanned, tournamentPlayers(regs).length),
    )
    if (error) throw new ConflictException(error)
    await this.prisma.$transaction(async (tx) => {
      await tx.tournamentRound.update({
        where: { id: round.id },
        data: { finishedAt: new Date(), endsAt: null, pausedRemainingSec: 0 },
      })
      await this.pairRound(tx, t, regs, round.number + 1)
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
    const pending = pendingTables(round.matches)
    if (pending)
      throw new ConflictException(
        `${pending} table${pending > 1 ? 's attendent leur' : ' attend son'} résultat`,
      )
    const regs = t.event.registrations.filter((r) => r.status === 'REGISTERED')
    const matches = engineMatches(t.rounds)
    const table = standings(tournamentPlayers(regs), matches)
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
      if (t.ranked && t.formatId) await this.applyRatings(tx, t.formatId, eventId, matches, table)
    })
    return this.changed(venueId, eventId)
  }

  private async applyRatings(
    tx: Tx,
    formatId: string,
    eventId: string,
    matches: ReturnType<typeof engineMatches>,
    table: ReturnType<typeof standings>,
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

  /** Après chaque changement : les joueurs qui suivent l'événement rechargent, l'orga reçoit sa vue. */
  private changed(venueId: string, eventId: string) {
    this.realtime.changed({ type: 'event', id: eventId })
    return this.orga(venueId, eventId)
  }
}
