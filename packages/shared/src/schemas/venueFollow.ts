import { z } from 'zod'

/** Suivre un lieu (LKO-63) : état pour le joueur connecté. */
export const venueFollowStateSchema = z.object({
  following: z.boolean(),
  notifyPush: z.boolean(),
})

export const venueFollowUpdateSchema = z.object({ notifyPush: z.boolean() })

/** « Lieux suivis » du profil. */
export const followedVenueSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  quarter: z.string().nullable(),
  isPartner: z.boolean(),
  notifyPush: z.boolean(),
  /** Événements publiés à venir */
  upcomingEventCount: z.number().int(),
})

export type VenueFollowState = z.output<typeof venueFollowStateSchema>
export type VenueFollowUpdate = z.input<typeof venueFollowUpdateSchema>
export type FollowedVenue = z.input<typeof followedVenueSchema>
