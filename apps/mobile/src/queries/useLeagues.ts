import type { LeagueInput } from '@lucko/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LEAGUE } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'

// Ligues maison (LKO-70) : liste et gestion dans l'espace lieu, classement public.

/** Ligues d'un lieu, vues des joueurs (fiche du lieu). */
export const useLeaguesQuery = (venueId: string | undefined) =>
  useQuery({
    queryKey: [LEAGUE.LIST, venueId],
    queryFn: () =>
      unwrap(api.GET('/leagues', { params: { query: { venueId: venueId as string } } })),
    enabled: !!venueId,
  })

/** Ligues du lieu, côté gérant et staff. */
export const useVenueLeaguesQuery = (venueId: string) =>
  useQuery({
    queryKey: [LEAGUE.VENUE_LIST, venueId],
    queryFn: () => unwrap(api.GET('/venues/{venueId}/leagues', { params: { path: { venueId } } })),
  })

/** Une ligue : barème, soirées, classement cumulé. */
export const useLeagueQuery = (id: string) =>
  useQuery({
    queryKey: [LEAGUE.GET, id],
    queryFn: () => unwrap(api.GET('/leagues/{id}', { params: { path: { id } } })),
  })

export function useLeagueMutations(venueId: string) {
  const client = useQueryClient()
  const onSuccess = () => {
    void client.invalidateQueries({ queryKey: [LEAGUE.VENUE_LIST, venueId] })
    void client.invalidateQueries({ queryKey: [LEAGUE.LIST, venueId] })
    void client.invalidateQueries({ queryKey: [LEAGUE.GET] })
  }

  const create = useMutation({
    mutationKey: [LEAGUE.SAVE, venueId],
    mutationFn: (body: LeagueInput) =>
      unwrap(api.POST('/venues/{venueId}/leagues', { params: { path: { venueId } }, body })),
    onSuccess,
  })

  const update = useMutation({
    mutationKey: [LEAGUE.SAVE, venueId, 'update'],
    mutationFn: ({ leagueId, ...body }: LeagueInput & { leagueId: string }) =>
      unwrap(
        api.PATCH('/venues/{venueId}/leagues/{leagueId}', {
          params: { path: { venueId, leagueId } },
          body,
        }),
      ),
    onSuccess,
  })

  const close = useMutation({
    mutationKey: [LEAGUE.CLOSE, venueId],
    mutationFn: (leagueId: string) =>
      unwrap(
        api.POST('/venues/{venueId}/leagues/{leagueId}/close', {
          params: { path: { venueId, leagueId } },
        }),
      ),
    onSuccess,
  })

  return { create, update, close }
}
