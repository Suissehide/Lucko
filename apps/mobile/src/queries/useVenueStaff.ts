import type {
  MyVenueClaim,
  VenueClaimCreateInput,
  VenueProposalInput,
  VenueStaffAddInput,
  VenueStaffRole,
} from '@lucko/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ME, VENUE_STAFF } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'

// Espace lieu : l'équipe du lieu, vue par son gérant (LKO-169), et « C'est mon lieu » (LKO-172).

// * QUERIES

export const useVenueStaffQuery = (venueId: string) =>
  useQuery({
    queryKey: [VENUE_STAFF.LIST, venueId],
    queryFn: () => unwrap(api.GET('/venues/{venueId}/staff', { params: { path: { venueId } } })),
  })

/**
 * Le lieu et ma dernière demande pour ce lieu (`claim` null si aucune). Relue à chaque ouverture, et
 * toutes les 20 s tant qu'elle attend : l'écran suit la décision de l'équipe sans rechargement.
 */
export const useMyVenueClaimQuery = (venueId: string | undefined, enabled = true) =>
  useQuery({
    queryKey: [VENUE_STAFF.MY_CLAIM, venueId],
    queryFn: () =>
      unwrap(api.GET('/venues/{venueId}/claim', { params: { path: { venueId: venueId ?? '' } } })),
    enabled: !!venueId && enabled,
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data?.claim?.status === 'PENDING' ? 20_000 : false),
  })

// * MUTATIONS

/** Ajouter, changer de rôle, retirer : la liste est remplacée ; le joueur concerné verra son profil à jour. */
export function useVenueStaffMutations(venueId: string) {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: [VENUE_STAFF.LIST, venueId] })
  // Mon propre rôle a pu changer (je passe staff, je quitte l'équipe) : « Mon lieu » se met à jour
  const onMine = () => Promise.all([onSuccess(), client.invalidateQueries({ queryKey: [ME.GET] })])

  const add = useMutation({
    mutationKey: [VENUE_STAFF.ADD, venueId],
    mutationFn: (body: VenueStaffAddInput) =>
      unwrap(api.POST('/venues/{venueId}/staff', { params: { path: { venueId } }, body })),
    onSuccess,
  })

  const setRole = useMutation({
    mutationKey: [VENUE_STAFF.SET_ROLE, venueId],
    mutationFn: ({ userId, role }: { userId: string; role: VenueStaffRole }) =>
      unwrap(
        api.PATCH('/venues/{venueId}/staff/{userId}', {
          params: { path: { venueId, userId } },
          body: { role },
        }),
      ),
    onSuccess: onMine,
  })

  const remove = useMutation({
    mutationKey: [VENUE_STAFF.REMOVE, venueId],
    mutationFn: (userId: string) =>
      unwrap(
        api.DELETE('/venues/{venueId}/staff/{userId}', { params: { path: { venueId, userId } } }),
      ),
    onSuccess,
  })

  const leave = useMutation({
    mutationKey: [VENUE_STAFF.LEAVE, venueId],
    mutationFn: () =>
      unwrap(api.POST('/venues/{venueId}/staff/leave', { params: { path: { venueId } } })),
    onSuccess: onMine,
  })

  return { add, setRole, remove, leave }
}

export function useClaimVenueMutation(venueId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: [VENUE_STAFF.CLAIM, venueId],
    mutationFn: (body: VenueClaimCreateInput) =>
      unwrap(api.POST('/venues/{venueId}/claim', { params: { path: { venueId } }, body })),
    onSuccess: (claim) =>
      client.setQueryData<MyVenueClaim>([VENUE_STAFF.MY_CLAIM, venueId], (mine) =>
        mine ? { ...mine, claim } : mine,
      ),
  })
}

/** Proposer un lieu absent de Lucko ; ApiError 409 s'il a déjà sa fiche ou a déjà été proposé. */
export const useProposeVenueMutation = () =>
  useMutation({
    mutationKey: [VENUE_STAFF.PROPOSE],
    mutationFn: (body: VenueProposalInput) => unwrap(api.POST('/venue-proposals', { body })),
  })
