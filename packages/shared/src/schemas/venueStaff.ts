import { z } from 'zod'
import { VENUE_CLAIM_STATUSES, VENUE_STAFF_ROLES, VENUE_TYPES } from '../constants'
import { isoDateTime } from './common'
import { pseudoSchema } from './user'

// Accès à l'espace lieu : équipe du lieu (LKO-168, 169, 170) et « C'est mon lieu » (LKO-172, 173).

/** Membre de l'équipe d'un lieu, vu par son gérant ou un admin. */
export const venueStaffMemberSchema = z.object({
  userId: z.string(),
  pseudo: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: z.enum(VENUE_STAFF_ROLES),
})
export type VenueStaffMember = z.input<typeof venueStaffMemberSchema>

/** POST /venues/:venueId/staff, PUT /admin/venues/:id/staff : rattacher un joueur par son pseudo. */
export const venueStaffAddSchema = z.object({
  pseudo: pseudoSchema,
  role: z.enum(VENUE_STAFF_ROLES),
})
export type VenueStaffAddInput = z.input<typeof venueStaffAddSchema>

/** PATCH /venues/:venueId/staff/:userId : changer le rôle d'un membre. */
export const venueStaffRoleSchema = z.object({ role: z.enum(VENUE_STAFF_ROLES) })
export type VenueStaffRoleInput = z.input<typeof venueStaffRoleSchema>

export const VENUE_CLAIM_MESSAGE_MAX = 1000

/** POST /venues/:venueId/claim : le joueur explique son lien avec le lieu, l'équipe vérifie. */
export const venueClaimCreateSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, { message: 'Dis-nous qui tu es dans ce lieu (10 caractères au moins)' })
    .max(VENUE_CLAIM_MESSAGE_MAX, { message: `${VENUE_CLAIM_MESSAGE_MAX} caractères maximum` }),
  /** Numéro pour que l'équipe rappelle et vérifie ; facultatif. */
  phone: z.string().trim().max(30, { message: '30 caractères maximum' }).default(''),
})
export type VenueClaimCreateInput = z.input<typeof venueClaimCreateSchema>

/** Demande vue par le joueur qui l'a faite (GET /venues/:venueId/claim), null s'il n'en a pas. */
export const venueClaimSchema = z.object({
  id: z.string(),
  status: z.enum(VENUE_CLAIM_STATUSES),
  message: z.string(),
  /** Motif d'un refus ; vide sinon. */
  reason: z.string(),
  createdAt: isoDateTime,
  decidedAt: isoDateTime.nullable(),
})
export type VenueClaim = z.input<typeof venueClaimSchema>

/**
 * GET /venues/:venueId/claim : le lieu revendiqué (son nom ne survit pas au passage par la connexion),
 * et `claim`, null si le joueur n'a jamais demandé à gérer ce lieu.
 */
export const myVenueClaimSchema = z.object({
  venue: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    address: z.string(),
    city: z.string(),
  }),
  claim: venueClaimSchema.nullable(),
})
export type MyVenueClaim = z.input<typeof myVenueClaimSchema>

/** Demande vue dans le back-office, avec le lieu et le joueur. */
export const adminVenueClaimSchema = venueClaimSchema.extend({
  phone: z.string(),
  venue: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    city: z.string(),
    /** Gérants déjà rattachés : une 2e demande sur un lieu qui a un gérant mérite un appel. */
    managerCount: z.number().int(),
  }),
  user: z.object({
    id: z.string(),
    pseudo: z.string().nullable(),
    email: z.string(),
  }),
})
export type AdminVenueClaim = z.input<typeof adminVenueClaimSchema>

/** GET /admin/venue-claims : en attente par défaut. */
export const adminVenueClaimQuerySchema = z.object({
  status: z.enum(VENUE_CLAIM_STATUSES).default('PENDING'),
})
export type AdminVenueClaimQuery = z.input<typeof adminVenueClaimQuerySchema>

/** POST /admin/venue-claims/:id/decision : accepter (le joueur devient gérant) ou refuser avec un motif. */
export const venueClaimDecisionSchema = z
  .object({
    approve: z.boolean(),
    reason: z.string().trim().max(500, { message: '500 caractères maximum' }).default(''),
  })
  .refine((d) => d.approve || d.reason.length > 0, {
    message: 'Explique le refus au joueur',
    path: ['reason'],
  })
export type VenueClaimDecisionInput = z.input<typeof venueClaimDecisionSchema>

/**
 * POST /venue-proposals : un joueur signale un lieu absent de Lucko. La fiche est créée « à valider »
 * (back-office › Lieux) ; avec `manages`, la proposition vaut aussi demande de gestion du lieu.
 */
export const venueProposalSchema = z
  .object({
    name: z.string().trim().min(2, { message: 'Indique le nom du lieu' }).max(120),
    type: z.enum(VENUE_TYPES),
    address: z.string().trim().min(5, { message: 'Choisis l’adresse dans la liste' }).max(200),
    city: z.string().trim().min(2, { message: 'Choisis l’adresse dans la liste' }).max(80),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    manages: z.boolean().default(false),
    /** Avec `manages` : qui est le joueur dans ce lieu, comme pour une revendication. */
    message: z
      .string()
      .trim()
      .max(VENUE_CLAIM_MESSAGE_MAX, { message: `${VENUE_CLAIM_MESSAGE_MAX} caractères maximum` })
      .default(''),
    phone: z.string().trim().max(30, { message: '30 caractères maximum' }).default(''),
  })
  .refine((p) => !p.manages || p.message.length >= 10, {
    message: 'Dis-nous qui tu es dans ce lieu (10 caractères au moins)',
    path: ['message'],
  })
export type VenueProposalInput = z.input<typeof venueProposalSchema>

/** Fiche créée, en attente de validation ; `claimed` : une demande de gestion l'accompagne. */
export const venueProposalResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  claimed: z.boolean(),
})
export type VenueProposalResult = z.input<typeof venueProposalResultSchema>
