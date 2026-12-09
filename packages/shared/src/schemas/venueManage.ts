import { z } from 'zod'
import {
  AVATAR_STATUSES,
  CLOSURE_KINDS,
  EVENT_TYPES,
  REGISTRATION_MODES,
  ROOM_MODES,
  VENUE_TYPES,
} from '../constants'
import { isoDateTime } from './common'

// Espace lieu, côté gérant : sa fiche (LKO-175 à 178) et l'accueil « Ce soir » (LKO-180).

export const VENUE_PHOTOS_MAX = 10
export const VENUE_PHOTO_MAX_BYTES = 8 * 1024 * 1024
export const VENUE_DESCRIPTION_MAX = 1000

const minute = z.number().int().min(0).max(1439)
const localDate = z.iso.date({ message: 'Date invalide' })
/** Texte facultatif : vide = null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `${max} caractères maximum` })
    .transform((v) => v || null)
    .nullable()
/** Montant en centimes, 0 à 500 € ; null = non renseigné. */
const cents = z.number().int().min(0).max(50_000).nullable()

/** PATCH /venues/:venueId/manage : infos pratiques que le gérant tient à jour (LKO-175). Nom et adresse : admin. */
export const venueInfoUpdateSchema = z
  .object({
    description: optionalText(VENUE_DESCRIPTION_MAX),
    phone: optionalText(40),
    website: z
      .union([z.literal(''), z.url({ message: 'Lien invalide (https://…)' })])
      .transform((v) => v || null)
      .nullable(),
    playFeeCents: cents,
    minSpendCents: cents,
    transitInfo: optionalText(200),
    tcgNote: optionalText(300),
    boardGameNote: optionalText(300),
    boardGameCount: z.number().int().min(0).max(10_000).nullable(),
  })
  .partial()
export type VenueInfoUpdateInput = z.input<typeof venueInfoUpdateSchema>

export const openingRangeSchema = z
  .object({
    weekday: z.number().int().min(1).max(7),
    opensAtMinute: minute,
    closesAtMinute: minute,
  })
  .refine((r) => r.opensAtMinute !== r.closesAtMinute, {
    message: 'L’ouverture et la fermeture ne peuvent pas être à la même heure',
  })

/** PUT /venues/:venueId/opening-hours : toute la semaine d'un coup ; un jour absent = fermé (LKO-176). */
export const openingHoursUpdateSchema = z.object({
  hours: z.array(openingRangeSchema).max(21, { message: '3 plages par jour au plus' }),
})
export type OpeningHoursUpdateInput = z.input<typeof openingHoursUpdateSchema>

/** POST /venues/:venueId/closures : fermeture exceptionnelle ou horaires modifiés (LKO-176). */
export const closureCreateSchema = z
  .object({
    startsOn: localDate,
    endsOn: localDate,
    kind: z.enum(CLOSURE_KINDS),
    label: z.string().trim().min(2, { message: 'Ex. « Vacances de Noël »' }).max(80),
    note: optionalText(200),
    opensAtMinute: minute.nullable(),
    closesAtMinute: minute.nullable(),
  })
  .refine((c) => c.endsOn >= c.startsOn, {
    message: 'La fin doit être après le début',
    path: ['endsOn'],
  })
  .refine((c) => c.kind === 'CLOSED' || (c.opensAtMinute !== null && c.closesAtMinute !== null), {
    message: 'Indique les horaires de ces jours-là',
    path: ['opensAtMinute'],
  })
export type ClosureCreateInput = z.input<typeof closureCreateSchema>

/** PUT /venues/:venueId/photos/order : ids dans l'ordre voulu, la première est la photo de couverture. */
export const photoOrderSchema = z.object({ ids: z.array(z.string()).max(VENUE_PHOTOS_MAX) })

/** PUT /venues/:venueId/games : jeux disponibles sur place (LKO-178). */
export const venueGamesUpdateSchema = z.object({
  gameIds: z.array(z.string()).max(100, { message: '100 jeux au plus' }),
})
export type VenueGamesUpdateInput = z.input<typeof venueGamesUpdateSchema>

/** GET /venues/:venueId/manage : la fiche telle que le gérant la modifie. */
export const venueManageSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  type: z.enum(VENUE_TYPES),
  address: z.string(),
  city: z.string(),
  isPartner: z.boolean(),
  description: z.string().nullable(),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  playFeeCents: z.number().int().nullable(),
  minSpendCents: z.number().int().nullable(),
  transitInfo: z.string().nullable(),
  tcgNote: z.string().nullable(),
  boardGameNote: z.string().nullable(),
  boardGameCount: z.number().int().nullable(),
  openingHours: z.array(
    z.object({ weekday: z.number().int(), opensAtMinute: minute, closesAtMinute: minute }),
  ),
  /** Fermetures qui ne sont pas encore passées. */
  closures: z.array(
    z.object({
      id: z.string(),
      startsOn: localDate,
      endsOn: localDate,
      kind: z.enum(CLOSURE_KINDS),
      label: z.string(),
      note: z.string().nullable(),
      opensAtMinute: minute.nullable(),
      closesAtMinute: minute.nullable(),
    }),
  ),
  /** `PENDING` : en attente d'un admin, pas encore visible des joueurs ; `REJECTED` : retirée. */
  photos: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      caption: z.string().nullable(),
      status: z.enum(AVATAR_STATUSES),
    }),
  ),
  gameIds: z.array(z.string()),
})
export type VenueManage = z.input<typeof venueManageSchema>

/** GET /venues/:venueId/tonight : accueil « Ce soir » de l'espace lieu (LKO-180). */
export const venueTonightSchema = z.object({
  /** Date locale du soir affiché. */
  date: localDate,
  /** Ouvert ce soir d'après les horaires et fermetures ; null si aucun horaire n'est saisi. */
  open: z.boolean().nullable(),
  events: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      type: z.enum(EVENT_TYPES),
      startsAt: isoDateTime,
      capacity: z.number().int().nullable(),
      /** Entrée libre ou billetterie externe : pas d'inscrits à compter. */
      registrationMode: z.enum(REGISTRATION_MODES),
      registered: z.number().int(),
      waitlisted: z.number().int(),
      checkedIn: z.number().int(),
    }),
  ),
  rooms: z.array(
    z.object({
      id: z.string(),
      startsAt: isoDateTime,
      mode: z.enum(ROOM_MODES),
      game: z.string(),
      players: z.number().int(),
      capacity: z.number().int(),
    }),
  ),
  /** Joueurs attendus ce soir : inscrits aux événements + joueurs des rooms (une personne comptée une fois). */
  expectedPlayers: z.number().int(),
  /** Venues Lucko déjà comptées ce soir (scan ou pointage), lieu partenaire seulement. */
  visits: z.number().int().nullable(),
})
export type VenueTonight = z.input<typeof venueTonightSchema>
