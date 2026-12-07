import type { VenueClaimStatus, VenueStaffAddInput } from '@lucko/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ADMIN, ADMIN_VENUE_STAFF } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'

// Back-office : équipe d'un lieu (LKO-168) et revendications « C'est mon lieu » (LKO-173).

// * QUERIES

export const useAdminVenueStaffQuery = (venueId: string) =>
  useQuery({
    queryKey: [ADMIN_VENUE_STAFF.LIST, venueId],
    queryFn: () =>
      unwrap(api.GET('/admin/venues/{id}/staff', { params: { path: { id: venueId } } })),
  })

export const useAdminVenueClaimsQuery = (status: VenueClaimStatus) =>
  useQuery({
    queryKey: [ADMIN_VENUE_STAFF.CLAIMS, status],
    queryFn: () => unwrap(api.GET('/admin/venue-claims', { params: { query: { status } } })),
  })

// * MUTATIONS

export function useAdminVenueStaffMutations(venueId: string) {
  const client = useQueryClient()
  const onSuccess = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: [ADMIN_VENUE_STAFF.LIST, venueId] }),
      client.invalidateQueries({ queryKey: [ADMIN.ACTIONS] }),
    ])

  const set = useMutation({
    mutationKey: [ADMIN_VENUE_STAFF.SET, venueId],
    mutationFn: (body: VenueStaffAddInput) =>
      unwrap(api.PUT('/admin/venues/{id}/staff', { params: { path: { id: venueId } }, body })),
    onSuccess,
  })

  const remove = useMutation({
    mutationKey: [ADMIN_VENUE_STAFF.REMOVE, venueId],
    mutationFn: (userId: string) =>
      unwrap(
        api.DELETE('/admin/venues/{id}/staff/{userId}', {
          params: { path: { id: venueId, userId } },
        }),
      ),
    onSuccess,
  })

  return { set, remove }
}

/** Trancher une demande : les files, le tableau de bord et le journal changent. */
export function useDecideVenueClaimMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: [ADMIN_VENUE_STAFF.DECIDE],
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason: string }) =>
      unwrap(
        api.POST('/admin/venue-claims/{id}/decision', {
          params: { path: { id } },
          body: { approve, reason },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: [ADMIN_VENUE_STAFF.CLAIMS] }),
        client.invalidateQueries({ queryKey: [ADMIN_VENUE_STAFF.LIST] }),
        client.invalidateQueries({ queryKey: [ADMIN.DASHBOARD] }),
        client.invalidateQueries({ queryKey: [ADMIN.ACTIONS] }),
      ]),
  })
}
