import type {
  RoundTimerInput,
  TournamentOrga,
  TournamentPlayerUpdateInput,
  TournamentPlayerView,
  TournamentResultInput,
  TournamentSettingsInput,
} from '@lucko/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EVENT, TOURNAMENT, VENUE_MANAGE } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { unwrap } from '@/lib/queryClient'
import { useRealtime } from '@/lib/realtime'

// Tournois (LKO-65 à 69) : pilotage par le lieu, vue joueur, écran TV.

// * QUERIES

/** Pilotage : rechargé en direct, et toutes les 30 s si la connexion temps réel décroche. */
export function useTournamentOrgaQuery(venueId: string, eventId: string) {
  const queryKey = [TOURNAMENT.ORGA, venueId, eventId]
  useRealtime({ type: 'event', id: eventId }, queryKey)
  return useQuery({
    queryKey,
    queryFn: () =>
      unwrap(
        api.GET('/venues/{venueId}/tournaments/{eventId}', {
          params: { path: { venueId, eventId } },
        }),
      ),
    refetchInterval: 30_000,
  })
}

/** Vue joueur : ma table, mon adversaire, le minuteur et le classement. */
export function useTournamentPlayerQuery(eventId: string, enabled = true) {
  const queryKey = [TOURNAMENT.PLAYER, eventId]
  useRealtime({ type: 'event', id: eventId }, queryKey, enabled)
  return useQuery({
    queryKey,
    queryFn: () =>
      unwrap(api.GET('/events/{id}/tournament', { params: { path: { id: eventId } } })),
    enabled,
    refetchInterval: 30_000,
  })
}

/** Écran TV : public (lien secret), rafraîchi toutes les 10 s. */
export const useTournamentTvQuery = (token: string) =>
  useQuery({
    queryKey: [TOURNAMENT.TV, token],
    queryFn: () => unwrap(api.GET('/tournaments/tv/{token}', { params: { path: { token } } })),
    refetchInterval: 10_000,
  })

// * MUTATIONS

/** Chaque action de l'orga renvoie le tournoi à jour ; la vue joueur et « Ce soir » se rechargent. */
export function useTournamentMutations(venueId: string, eventId: string) {
  const client = useQueryClient()
  const path = { venueId, eventId }
  const onSuccess = (data: TournamentOrga) => {
    client.setQueryData([TOURNAMENT.ORGA, venueId, eventId], data)
    void client.invalidateQueries({ queryKey: [TOURNAMENT.PLAYER, eventId] })
    void client.invalidateQueries({ queryKey: [VENUE_MANAGE.TONIGHT, venueId] })
  }

  const settings = useMutation({
    mutationKey: [TOURNAMENT.SETTINGS, eventId],
    mutationFn: (body: TournamentSettingsInput) =>
      unwrap(api.PATCH('/venues/{venueId}/tournaments/{eventId}', { params: { path }, body })),
    onSuccess,
  })

  const updatePlayer = useMutation({
    mutationKey: [TOURNAMENT.PLAYER_UPDATE, eventId],
    mutationFn: ({ userId, ...body }: TournamentPlayerUpdateInput & { userId: string }) =>
      unwrap(
        api.PATCH('/venues/{venueId}/tournaments/{eventId}/players/{userId}', {
          params: { path: { ...path, userId } },
          body,
        }),
      ),
    onSuccess,
  })

  const start = useMutation({
    mutationKey: [TOURNAMENT.START, eventId],
    mutationFn: () =>
      unwrap(api.POST('/venues/{venueId}/tournaments/{eventId}/start', { params: { path } })),
    onSuccess,
  })

  const timer = useMutation({
    mutationKey: [TOURNAMENT.TIMER, eventId],
    mutationFn: (body: RoundTimerInput) =>
      unwrap(api.POST('/venues/{venueId}/tournaments/{eventId}/timer', { params: { path }, body })),
    onSuccess,
  })

  const result = useMutation({
    mutationKey: [TOURNAMENT.RESULT, eventId],
    mutationFn: ({ matchId, ...body }: TournamentResultInput & { matchId: string }) =>
      unwrap(
        api.PUT('/venues/{venueId}/tournaments/{eventId}/matches/{matchId}', {
          params: { path: { ...path, matchId } },
          body,
        }),
      ),
    onSuccess,
  })

  const nextRound = useMutation({
    mutationKey: [TOURNAMENT.NEXT, eventId],
    mutationFn: () =>
      unwrap(api.POST('/venues/{venueId}/tournaments/{eventId}/rounds/next', { params: { path } })),
    onSuccess,
  })

  const drop = useMutation({
    mutationKey: [TOURNAMENT.DROP, eventId],
    mutationFn: (userId: string) =>
      unwrap(
        api.POST('/venues/{venueId}/tournaments/{eventId}/players/{userId}/drop', {
          params: { path: { ...path, userId } },
        }),
      ),
    onSuccess,
  })

  const close = useMutation({
    mutationKey: [TOURNAMENT.CLOSE, eventId],
    mutationFn: () =>
      unwrap(api.POST('/venues/{venueId}/tournaments/{eventId}/close', { params: { path } })),
    onSuccess,
  })

  const tvToken = useMutation({
    mutationKey: [TOURNAMENT.TV_TOKEN, eventId],
    mutationFn: () =>
      unwrap(api.POST('/venues/{venueId}/tournaments/{eventId}/tv-token', { params: { path } })),
    onSuccess,
  })

  return { settings, updatePlayer, start, timer, result, nextRound, drop, close, tvToken }
}

/** Côté joueur : déposer sa decklist, abandonner. */
export function useTournamentPlayerMutations(eventId: string) {
  const client = useQueryClient()
  const params = { params: { path: { id: eventId } } }
  const onSuccess = (data: TournamentPlayerView) => {
    client.setQueryData([TOURNAMENT.PLAYER, eventId], data)
    void client.invalidateQueries({ queryKey: [EVENT.GET, eventId] })
  }

  const decklist = useMutation({
    mutationKey: [TOURNAMENT.DECKLIST, eventId],
    mutationFn: (text: string) =>
      unwrap(api.PUT('/events/{id}/tournament/decklist', { ...params, body: { decklist: text } })),
    onSuccess,
  })

  const drop = useMutation({
    mutationKey: [TOURNAMENT.MY_DROP, eventId],
    mutationFn: () => unwrap(api.POST('/events/{id}/tournament/drop', params)),
    onSuccess,
  })

  return { decklist, drop }
}
