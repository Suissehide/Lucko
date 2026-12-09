import type {
  ClosureCreateInput,
  OpeningHoursUpdateInput,
  VenueInfoUpdateInput,
  VenueManage,
} from '@lucko/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EXPLORE, VENUE, VENUE_MANAGE } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'

// Espace lieu : la fiche que le gérant tient à jour (LKO-175 à 178) et l'accueil « Ce soir » (LKO-180).

// * QUERIES

export const useVenueManageQuery = (venueId: string) =>
  useQuery({
    queryKey: [VENUE_MANAGE.GET, venueId],
    queryFn: () => unwrap(api.GET('/venues/{venueId}/manage', { params: { path: { venueId } } })),
  })

/** Soirée en cours, rafraîchie chaque minute : les inscriptions et pointages bougent pendant la soirée. */
export const useVenueTonightQuery = (venueId: string) =>
  useQuery({
    queryKey: [VENUE_MANAGE.TONIGHT, venueId],
    queryFn: () => unwrap(api.GET('/venues/{venueId}/tonight', { params: { path: { venueId } } })),
    refetchInterval: 60_000,
  })

// * MUTATIONS

/** Chaque modification renvoie la fiche à jour ; la fiche publique et l'exploration se rechargent. */
export function useVenueManageMutations(venueId: string) {
  const client = useQueryClient()
  const path = { params: { path: { venueId } } }
  const onSuccess = (venue: VenueManage) => {
    client.setQueryData([VENUE_MANAGE.GET, venueId], venue)
    return Promise.all([
      client.invalidateQueries({ queryKey: [VENUE.GET, venue.slug] }),
      client.invalidateQueries({ queryKey: [EXPLORE.TONIGHT] }),
      client.invalidateQueries({ queryKey: [EXPLORE.VENUES] }),
      client.invalidateQueries({ queryKey: [VENUE_MANAGE.TONIGHT, venueId] }),
    ])
  }

  const update = useMutation({
    mutationKey: [VENUE_MANAGE.UPDATE, venueId],
    mutationFn: (body: VenueInfoUpdateInput) =>
      unwrap(api.PATCH('/venues/{venueId}/manage', { ...path, body })),
    onSuccess,
  })

  const setHours = useMutation({
    mutationKey: [VENUE_MANAGE.SET_HOURS, venueId],
    mutationFn: (body: OpeningHoursUpdateInput) =>
      unwrap(api.PUT('/venues/{venueId}/opening-hours', { ...path, body })),
    onSuccess,
  })

  const addClosure = useMutation({
    mutationKey: [VENUE_MANAGE.ADD_CLOSURE, venueId],
    mutationFn: (body: ClosureCreateInput) =>
      unwrap(api.POST('/venues/{venueId}/closures', { ...path, body })),
    onSuccess,
  })

  const removeClosure = useMutation({
    mutationKey: [VENUE_MANAGE.REMOVE_CLOSURE, venueId],
    mutationFn: (closureId: string) =>
      unwrap(
        api.DELETE('/venues/{venueId}/closures/{closureId}', {
          params: { path: { venueId, closureId } },
        }),
      ),
    onSuccess,
  })

  /** Photo JPEG préparée par `pickVenuePhoto`. ApiError 409 : 10 photos déjà. */
  const addPhoto = useMutation({
    mutationKey: [VENUE_MANAGE.ADD_PHOTO, venueId],
    mutationFn: (file: FormData) =>
      unwrap(
        api.POST('/venues/{venueId}/photos', {
          ...path,
          body: file as never,
          bodySerializer: (body) => body,
        }),
      ),
    onSuccess,
  })

  const removePhoto = useMutation({
    mutationKey: [VENUE_MANAGE.REMOVE_PHOTO, venueId],
    mutationFn: (photoId: string) =>
      unwrap(
        api.DELETE('/venues/{venueId}/photos/{photoId}', {
          params: { path: { venueId, photoId } },
        }),
      ),
    onSuccess,
  })

  const orderPhotos = useMutation({
    mutationKey: [VENUE_MANAGE.ORDER_PHOTOS, venueId],
    mutationFn: (ids: string[]) =>
      unwrap(api.PUT('/venues/{venueId}/photos/order', { ...path, body: { ids } })),
    onSuccess,
  })

  const setGames = useMutation({
    mutationKey: [VENUE_MANAGE.SET_GAMES, venueId],
    mutationFn: (gameIds: string[]) =>
      unwrap(api.PUT('/venues/{venueId}/games', { ...path, body: { gameIds } })),
    onSuccess,
  })

  return {
    update,
    setHours,
    addClosure,
    removeClosure,
    addPhoto,
    removePhoto,
    orderPhotos,
    setGames,
  }
}
