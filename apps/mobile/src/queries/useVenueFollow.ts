import type { FillTonightInput, VenueDetail } from '@lucko/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FILL_TONIGHT, VENUE, VENUE_FOLLOW } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'

// Lieux suivis (LKO-63) et « Remplir ce soir » (LKO-93).

export const useFollowedVenuesQuery = (enabled = true) =>
  useQuery({
    queryKey: [VENUE_FOLLOW.MINE],
    queryFn: () => unwrap(api.GET('/me/followed-venues')),
    enabled,
  })

/** Suivre / ne plus suivre, avec mise à jour immédiate de la fiche (annulée en cas d'erreur). */
export function useFollowVenue(venue: { id: string; slug: string }) {
  const client = useQueryClient()
  const key = [VENUE.GET, venue.slug]
  return useMutation({
    mutationKey: [VENUE_FOLLOW.FOLLOW, venue.id],
    mutationFn: (follow: boolean) => {
      const params = { params: { path: { venueId: venue.id } } }
      return unwrap(
        follow
          ? api.POST('/venues/{venueId}/follow', params)
          : api.DELETE('/venues/{venueId}/follow', params),
      )
    },
    onMutate: async (follow) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData<VenueDetail>(key)
      if (before) client.setQueryData(key, { ...before, following: follow })
      return { before }
    },
    onError: (_error, _follow, context) => {
      if (context?.before) client.setQueryData(key, context.before)
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key })
      void client.invalidateQueries({ queryKey: [VENUE_FOLLOW.MINE] })
    },
  })
}

/** Couper ou rétablir les notifications d'un lieu suivi (profil). */
export function useFollowNotify() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: [VENUE_FOLLOW.NOTIFY],
    mutationFn: ({ venueId, notifyPush }: { venueId: string; notifyPush: boolean }) =>
      unwrap(
        api.PATCH('/venues/{venueId}/follow', {
          params: { path: { venueId } },
          body: { notifyPush },
        }),
      ),
    onSettled: () => void client.invalidateQueries({ queryKey: [VENUE_FOLLOW.MINE] }),
  })
}

export const useFillTonightQuery = (venueId: string) =>
  useQuery({
    queryKey: [FILL_TONIGHT.GET, venueId],
    queryFn: () =>
      unwrap(api.GET('/venues/{venueId}/fill-tonight', { params: { path: { venueId } } })),
  })

/** Joueurs touchés par l'alerte telle que remplie ; `null` tant que le formulaire est incomplet. */
export const useFillTonightPreview = (venueId: string, input: FillTonightInput | null) =>
  useQuery({
    queryKey: [FILL_TONIGHT.PREVIEW, venueId, input],
    queryFn: () =>
      unwrap(
        api.POST('/venues/{venueId}/fill-tonight/preview', {
          params: { path: { venueId } },
          body: input as FillTonightInput,
        }),
      ),
    enabled: input !== null,
    placeholderData: keepPreviousData,
  })

export function useSendFillTonight(venueId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: [FILL_TONIGHT.SEND, venueId],
    mutationFn: (body: FillTonightInput) =>
      unwrap(api.POST('/venues/{venueId}/fill-tonight', { params: { path: { venueId } }, body })),
    onSuccess: () => void client.invalidateQueries({ queryKey: [FILL_TONIGHT.GET, venueId] }),
  })
}
