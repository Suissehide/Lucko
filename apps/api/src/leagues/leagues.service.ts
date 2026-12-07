import { type LeagueInput, leagueStandings } from '@lucko/shared'
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { TournamentsService } from '../tournaments/tournaments.service'

const toLocalDate = (date: Date) => date.toISOString().slice(0, 10)
const fromLocalDate = (day: string) => new Date(`${day}T00:00:00Z`)

const include = {
  venue: { select: { id: true, name: true, slug: true } },
  game: { select: { id: true, name: true } },
  tournaments: {
    select: {
      eventId: true,
      status: true,
      event: { select: { title: true, startsAt: true, status: true } },
    },
  },
} satisfies Prisma.LeagueInclude

type Loaded = Prisma.LeagueGetPayload<{ include: typeof include }>

/**
 * Ligues maison (LKO-70) : un lieu rattache ses tournois à une ligue ; le classement cumule les points
 * de chaque soirée clôturée selon le barème (participation, victoires, place), N meilleures soirées.
 */
@Injectable()
export class LeaguesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tournaments: TournamentsService,
  ) {}

  private data(input: LeagueInput) {
    return {
      ...input,
      startsOn: fromLocalDate(input.startsOn),
      endsOn: fromLocalDate(input.endsOn),
    }
  }

  private async load(id: string, venueId?: string) {
    const league = await this.prisma.league.findUnique({ where: { id }, include })
    if (!league || (venueId && league.venueId !== venueId))
      throw new NotFoundException('Ligue introuvable')
    return league
  }

  /** Tournois de la ligue encore visibles (événement non annulé), dans l'ordre des dates. */
  private events(league: Loaded) {
    return league.tournaments
      .filter((t) => t.event.status !== 'CANCELLED' && t.event.status !== 'HIDDEN')
      .sort((a, b) => a.event.startsAt.getTime() - b.event.startsAt.getTime())
  }

  async list(venueId: string) {
    const leagues = await this.prisma.league.findMany({
      where: { venueId },
      include,
      orderBy: [{ finishedAt: { sort: 'desc', nulls: 'first' } }, { startsOn: 'desc' }],
    })
    return Promise.all(
      leagues.map(async (league) => {
        const events = this.events(league)
        const results = await this.tournaments.finalResults(events.map((t) => t.eventId))
        return {
          ...this.common(league),
          tournaments: events.length,
          players: new Set(results.flatMap((r) => r.players.map((p) => p.id))).size,
        }
      }),
    )
  }

  private common(league: Loaded) {
    return {
      id: league.id,
      name: league.name,
      game: league.game,
      startsOn: toLocalDate(league.startsOn),
      endsOn: toLocalDate(league.endsOn),
      prizes: league.prizes,
      finished: league.finishedAt !== null,
    }
  }

  /** Ligue, ses soirées et son classement cumulé. */
  async get(id: string, venueId?: string) {
    const league = await this.load(id, venueId)
    const events = this.events(league)
    const results = await this.tournaments.finalResults(events.map((t) => t.eventId))
    const table = leagueStandings(results, {
      participation: league.participationPoints,
      win: league.winPoints,
      places: league.placePoints,
      bestOf: league.bestOf,
    })
    const ids = table.map((s) => s.id)
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, pseudo: true },
    })
    const pseudo = new Map(users.map((u) => [u.id, u.pseudo ?? 'Joueur']))
    return {
      ...this.common(league),
      venue: league.venue,
      gameId: league.gameId,
      participationPoints: league.participationPoints,
      winPoints: league.winPoints,
      placePoints: league.placePoints,
      bestOf: league.bestOf,
      tournaments: events.map((t) => ({
        eventId: t.eventId,
        title: t.event.title,
        startsAt: t.event.startsAt,
        status: t.status,
      })),
      standings: table.map((s) => ({ ...s, pseudo: pseudo.get(s.id) ?? 'Joueur' })),
    }
  }

  async create(venueId: string, input: LeagueInput) {
    const league = await this.prisma.league.create({ data: { venueId, ...this.data(input) } })
    return this.get(league.id, venueId)
  }

  async update(venueId: string, id: string, input: LeagueInput) {
    const league = await this.load(id, venueId)
    if (league.finishedAt) throw new ConflictException('La ligue est terminée')
    await this.prisma.league.update({ where: { id }, data: this.data(input) })
    return this.get(id, venueId)
  }

  /** Clôture : classement figé, plus de tournoi rattachable. */
  async close(venueId: string, id: string) {
    const league = await this.load(id, venueId)
    const running = league.tournaments.filter(
      (t) => t.status !== 'FINISHED' && t.event.status === 'PUBLISHED',
    ).length
    if (running)
      throw new ConflictException(
        `${running} tournoi${running > 1 ? 's' : ''} de la ligue ${running > 1 ? 'ne sont' : 'n’est'} pas clôturé${running > 1 ? 's' : ''}`,
      )
    await this.prisma.league.update({ where: { id }, data: { finishedAt: new Date() } })
    return this.get(id, venueId)
  }
}
