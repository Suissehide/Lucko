import { z } from 'zod'
import { isoDateTime } from './common'

// Tournois des lieux (LKO-65 à 69) : réglages et pilotage par l'orga, vue joueur, écran TV.

export const TOURNAMENT_STATUSES = ['SETUP', 'RUNNING', 'FINISHED'] as const
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number]
export const TOURNAMENT_STATUS_LABELS: Record<TournamentStatus, string> = {
  SETUP: 'Inscriptions',
  RUNNING: 'En cours',
  FINISHED: 'Terminé',
}
export const TOURNAMENT_STRUCTURES = ['SWISS', 'ELIMINATION', 'PODS'] as const
export type TournamentStructure = (typeof TOURNAMENT_STRUCTURES)[number]
export const TOURNAMENT_STRUCTURE_LABELS: Record<TournamentStructure, string> = {
  SWISS: 'Rondes suisses',
  ELIMINATION: 'Élimination directe',
  PODS: 'Pods Commander',
}
export const TOURNAMENT_PHASES = ['SWISS', 'ELIMINATION', 'PODS'] as const

export const PENALTY_KINDS = ['WARNING', 'GAME_LOSS', 'MATCH_LOSS', 'DISQUALIFICATION'] as const
export type PenaltyKind = (typeof PENALTY_KINDS)[number]
export const PENALTY_LABELS: Record<PenaltyKind, string> = {
  WARNING: 'Avertissement',
  GAME_LOSS: 'Perte de manche',
  MATCH_LOSS: 'Perte du match',
  DISQUALIFICATION: 'Disqualification',
}

export const TOURNAMENT_ROUNDS_MAX = 15
export const DECKLIST_MAX = 6000

/** PATCH réglages : avant le début seulement (les lots restent modifiables). */
export const tournamentSettingsSchema = z
  .object({
    formatId: z.string().nullable(),
    /** null : nombre de rondes conseillé selon les joueurs pointés */
    roundsPlanned: z.number().int().min(1).max(TOURNAMENT_ROUNDS_MAX).nullable(),
    roundMinutes: z
      .number()
      .int()
      .min(10, { message: '10 minutes au moins' })
      .max(180, { message: '3 heures au plus' }),
    ranked: z.boolean(),
    decklistRequired: z.boolean(),
    structure: z.enum(TOURNAMENT_STRUCTURES),
    /** Suisse : coupure en élimination directe après la dernière ronde (0 = aucune) */
    topCut: z.union([z.literal(0), z.literal(4), z.literal(8)]),
    /** Ligue maison du lieu (LKO-70) ; null = hors ligue */
    leagueId: z.string().nullable(),
    prizes: z
      .string()
      .trim()
      .max(300, { message: '300 caractères maximum' })
      .transform((v) => v || null)
      .nullable(),
  })
  .partial()
export type TournamentSettingsInput = z.input<typeof tournamentSettingsSchema>

/** Check-in, payé sur place : par l'orga, joueur par joueur. */
export const tournamentPlayerUpdateSchema = z
  .object({ checkedIn: z.boolean(), paid: z.boolean() })
  .partial()
export type TournamentPlayerUpdateInput = z.input<typeof tournamentPlayerUpdateSchema>

/** Check-in en scannant le QR Lucko du joueur. */
export const tournamentQrCheckInSchema = z.object({ token: z.string().min(1) })

/** Résultat d'une table, en manches (ex. 2-1, 1-1 avec une nulle). */
export const tournamentResultSchema = z
  .object({
    winsA: z.number().int().min(0).max(3),
    winsB: z.number().int().min(0).max(3),
    draws: z.number().int().min(0).max(3),
  })
  .refine((r) => r.winsA + r.winsB + r.draws >= 1, { message: 'Saisis au moins une manche' })
export type TournamentResultInput = z.input<typeof tournamentResultSchema>

/** Pod Commander : place de chaque siège (même ordre que les sièges), ou partie nulle. */
export const podResultSchema = z
  .object({
    draw: z.boolean(),
    places: z.array(z.number().int().min(1).max(4)).max(4).nullable(),
  })
  .refine((r) => r.draw || r.places !== null, { message: 'Donne les places ou une partie nulle' })
export type PodResultInput = z.input<typeof podResultSchema>

/** Score déclaré par un joueur, de son point de vue : ses manches, celles de l'adversaire, les nulles. */
export const tournamentReportSchema = z
  .object({
    mine: z.number().int().min(0).max(3),
    theirs: z.number().int().min(0).max(3),
    draws: z.number().int().min(0).max(3),
  })
  .refine((r) => r.mine + r.theirs + r.draws >= 1, { message: 'Saisis au moins une manche' })
export type TournamentReportInput = z.input<typeof tournamentReportSchema>

/** Réponse de l'adversaire au score déclaré. */
export const tournamentConfirmSchema = z.object({ agree: z.boolean() })

export const tournamentPenaltySchema = z.object({
  userId: z.string(),
  kind: z.enum(PENALTY_KINDS),
  reason: z
    .string()
    .trim()
    .min(3, { message: 'Indique le motif' })
    .max(300, { message: '300 caractères maximum' }),
})
export type TournamentPenaltyInput = z.input<typeof tournamentPenaltySchema>

export const TIMER_ACTIONS = ['pause', 'resume', 'add', 'restart'] as const
export const roundTimerSchema = z.object({
  action: z.enum(TIMER_ACTIONS),
  /** `add` : minutes ajoutées (ou retirées si négatif) */
  minutes: z.number().int().min(-30).max(30).optional(),
})
export type RoundTimerInput = z.input<typeof roundTimerSchema>

export const decklistSchema = z.object({
  decklist: z
    .string()
    .trim()
    .max(DECKLIST_MAX, { message: `${DECKLIST_MAX} caractères maximum` }),
})

const playerRef = z.object({ id: z.string(), pseudo: z.string() })

const matchSchema = z.object({
  id: z.string(),
  table: z.number().int(),
  a: playerRef,
  /** null : bye */
  b: playerRef.nullable(),
  winsA: z.number().int().nullable(),
  winsB: z.number().int().nullable(),
  draws: z.number().int(),
  validated: z.boolean(),
  /** Score déclaré par un joueur, en attente de l'autre (LKO-67) */
  report: z
    .object({
      byId: z.string(),
      winsA: z.number().int(),
      winsB: z.number().int(),
      draws: z.number().int(),
    })
    .nullable(),
  /** Les joueurs ne sont pas d'accord : l'orga tranche */
  disputed: z.boolean(),
})
export type TournamentMatch = z.infer<typeof matchSchema>

const podSchema = z.object({
  id: z.string(),
  table: z.number().int(),
  /** Dans l'ordre de jeu */
  seats: z.array(playerRef.extend({ place: z.number().int().nullable() })),
  draw: z.boolean(),
  validated: z.boolean(),
})
export type TournamentPod = z.infer<typeof podSchema>

const roundSchema = z.object({
  number: z.number().int(),
  phase: z.enum(TOURNAMENT_PHASES),
  /** Élimination : « Quarts », « Demies », « Finale » */
  label: z.string(),
  endsAt: isoDateTime.nullable(),
  pausedRemainingSec: z.number().int().nullable(),
  finished: z.boolean(),
  matches: z.array(matchSchema),
  pods: z.array(podSchema),
})
export type TournamentRound = z.input<typeof roundSchema>

const standingSchema = z.object({
  rank: z.number().int(),
  id: z.string(),
  pseudo: z.string(),
  points: z.number().int(),
  wins: z.number().int(),
  losses: z.number().int(),
  draws: z.number().int(),
  omwp: z.number(),
  gwp: z.number(),
  ogwp: z.number(),
  dropped: z.boolean(),
  /** Élimination : « Vainqueur », « Finale », « Top 4 », « Top 8 » */
  cut: z.string().nullable(),
})
export type TournamentStanding = z.infer<typeof standingSchema>

const commonView = {
  eventId: z.string(),
  title: z.string(),
  startsAt: isoDateTime,
  venue: z.object({ id: z.string(), name: z.string() }),
  status: z.enum(TOURNAMENT_STATUSES),
  structure: z.enum(TOURNAMENT_STRUCTURES),
  topCut: z.number().int(),
  league: z.object({ id: z.string(), name: z.string() }).nullable(),
  format: z.string().nullable(),
  ranked: z.boolean(),
  prizes: z.string().nullable(),
  roundMinutes: z.number().int(),
  /** Rondes prévues, ou conseillées selon les joueurs pointés */
  roundsTotal: z.number().int(),
  /** Ronde en cours ou dernière jouée ; null avant le début */
  currentRound: roundSchema.nullable(),
  standings: z.array(standingSchema),
}

/** GET /venues/:venueId/tournaments/:eventId : tout ce que l'orga pilote. */
export const tournamentOrgaSchema = z.object({
  ...commonView,
  formatId: z.string().nullable(),
  roundsPlanned: z.number().int().nullable(),
  decklistRequired: z.boolean(),
  /** Formats des jeux de l'événement, pour choisir celui des LK */
  formats: z.array(z.object({ id: z.string(), label: z.string() })),
  capacity: z.number().int().nullable(),
  tvToken: z.string(),
  players: z.array(
    z.object({
      id: z.string(),
      pseudo: z.string(),
      status: z.enum(['REGISTERED', 'WAITLISTED']),
      checkedIn: z.boolean(),
      paid: z.boolean(),
      decklist: z.string().nullable(),
      dropped: z.boolean(),
    }),
  ),
  rounds: z.array(roundSchema),
  /** Ligues ouvertes du lieu, pour y rattacher le tournoi */
  leagues: z.array(z.object({ id: z.string(), name: z.string() })),
  penalties: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      pseudo: z.string(),
      round: z.number().int().nullable(),
      kind: z.enum(PENALTY_KINDS),
      reason: z.string(),
      createdAt: isoDateTime,
    }),
  ),
})
export type TournamentOrga = z.input<typeof tournamentOrgaSchema>

/** GET /events/:id/tournament : vue joueur (ma table, mon adversaire, classement). */
export const tournamentPlayerViewSchema = z.object({
  ...commonView,
  decklistRequired: z.boolean(),
  /** null : joueur non connecté ou non inscrit */
  me: z
    .object({
      checkedIn: z.boolean(),
      decklist: z.string().nullable(),
      dropped: z.boolean(),
      /** Ma table dans la ronde en cours */
      match: matchSchema.nullable(),
      /** Mon pod Commander dans la ronde en cours */
      pod: podSchema.nullable(),
      /** Mes pénalités, visibles de moi seul */
      penalties: z.array(
        z.object({
          kind: z.enum(PENALTY_KINDS),
          reason: z.string(),
          round: z.number().int().nullable(),
        }),
      ),
    })
    .nullable(),
})
export type TournamentPlayerView = z.input<typeof tournamentPlayerViewSchema>

/** GET /tournaments/tv/:token : écran du lieu (LKO-68), pseudos seulement. */
export const tournamentTvSchema = z.object(commonView)
export type TournamentTv = z.input<typeof tournamentTvSchema>
