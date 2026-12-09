import { z } from 'zod'
import { FILL_TONIGHT_MESSAGE_MAX, FILL_TONIGHT_PLACES_MAX } from '../fillTonight'
import { isoDateTime } from './common'

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Heure HH:MM' })
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** « Remplir ce soir » (LKO-93) : la soirée proposée ce soir, et l'alerte qui l'annonce. */
export const fillTonightInputSchema = z.object({
  /** Jeux ciblés ; vide = tous les joueurs proches, quel que soit leur jeu */
  gameIds: z.array(z.string()).max(6).default([]),
  startTime: timeSchema,
  /** Avant `startTime` : la soirée finit après minuit */
  endTime: timeSchema.nullable().default(null),
  places: z.number().int().min(1).max(FILL_TONIGHT_PLACES_MAX),
  message: z.string().trim().min(3).max(FILL_TONIGHT_MESSAGE_MAX),
  /** Avantage offert ce soir (prérempli avec l'avantage Lucko du lieu) */
  perk: z.string().trim().max(120).nullable().default(null),
})

/** Joueurs touchés avant l'envoi : proches compatibles et abonnés, sans doublon. */
export const fillTonightAudienceSchema = z.object({
  nearby: z.number().int(),
  followers: z.number().int(),
  total: z.number().int(),
})

export const fillTonightCampaignSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  date: localDate,
  startsAt: isoDateTime,
  endsAt: isoDateTime.nullable(),
  games: z.array(z.object({ id: z.string(), name: z.string() })),
  places: z.number().int(),
  message: z.string(),
  perk: z.string().nullable(),
  recipients: z.number().int(),
  /** Inscrits à la soirée (« J'y vais ») */
  registered: z.number().int(),
  /** Inscrits pointés sur place */
  checkedIn: z.number().int(),
  createdAt: isoDateTime,
})

/** Écran « Remplir ce soir » du lieu. */
export const fillTonightViewSchema = z.object({
  date: localDate,
  /** Alerte de ce soir, déjà envoyée */
  tonight: fillTonightCampaignSchema.nullable(),
  followers: z.number().int(),
  /** Jeux proposés dans le formulaire : ceux du lieu */
  games: z.array(z.object({ id: z.string(), name: z.string() })),
  defaultPerk: z.string().nullable(),
  history: z.array(fillTonightCampaignSchema),
})

export type FillTonightInput = z.input<typeof fillTonightInputSchema>
export type FillTonightAudience = z.output<typeof fillTonightAudienceSchema>
export type FillTonightCampaign = z.input<typeof fillTonightCampaignSchema>
export type FillTonightView = z.input<typeof fillTonightViewSchema>
