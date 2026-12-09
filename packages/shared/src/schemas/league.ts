import { z } from 'zod'
import { isoDateTime } from './common'
import { TOURNAMENT_STATUSES } from './tournament'

// Ligues maison d'un lieu (LKO-70) : barème, tournois rattachés, classement cumulé.

const localDate = z.iso.date({ message: 'Date invalide' })

/** Création ou modification d'une ligue par le gérant. */
export const leagueInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, { message: 'Ex. « Ligue Lorcana d’hiver »' })
      .max(80, { message: '80 caractères maximum' }),
    gameId: z.string().nullable(),
    startsOn: localDate,
    endsOn: localDate,
    participationPoints: z.number().int().min(0).max(20),
    winPoints: z.number().int().min(0).max(20),
    /** Points par place finale : 1er, 2e… (8 places au plus) */
    placePoints: z.array(z.number().int().min(0).max(100)).max(8),
    /** Garder les N meilleures soirées ; null = toutes */
    bestOf: z.number().int().min(1).max(52).nullable(),
    prizes: z
      .string()
      .trim()
      .max(300, { message: '300 caractères maximum' })
      .transform((v) => v || null)
      .nullable(),
  })
  .refine((l) => l.endsOn >= l.startsOn, {
    message: 'La fin doit être après le début',
    path: ['endsOn'],
  })
export type LeagueInput = z.input<typeof leagueInputSchema>

const leagueCommon = {
  id: z.string(),
  name: z.string(),
  game: z.object({ id: z.string(), name: z.string() }).nullable(),
  startsOn: localDate,
  endsOn: localDate,
  prizes: z.string().nullable(),
  finished: z.boolean(),
}

/** Ligue dans une liste (espace lieu, fiche du lieu). */
export const leagueSummarySchema = z.object({
  ...leagueCommon,
  tournaments: z.number().int(),
  players: z.number().int(),
})
export type LeagueSummary = z.input<typeof leagueSummarySchema>

/** GET /leagues/:id : barème, soirées et classement (public). */
export const leagueSchema = z.object({
  ...leagueCommon,
  venue: z.object({ id: z.string(), name: z.string(), slug: z.string() }),
  gameId: z.string().nullable(),
  participationPoints: z.number().int(),
  winPoints: z.number().int(),
  placePoints: z.array(z.number().int()),
  bestOf: z.number().int().nullable(),
  tournaments: z.array(
    z.object({
      eventId: z.string(),
      title: z.string(),
      startsAt: isoDateTime,
      status: z.enum(TOURNAMENT_STATUSES),
    }),
  ),
  standings: z.array(
    z.object({
      rank: z.number().int(),
      id: z.string(),
      pseudo: z.string(),
      points: z.number().int(),
      events: z.number().int(),
      wins: z.number().int(),
      history: z.array(
        z.object({ eventId: z.string(), points: z.number().int(), counted: z.boolean() }),
      ),
    }),
  ),
})
export type League = z.input<typeof leagueSchema>

/** GET /leagues?venueId= : ligues d'un lieu, en cours d'abord (fiche du lieu, public). */
export const leagueListQuerySchema = z.object({ venueId: z.string() })
