import { HOME_SAFETY_VERSION, type UpdateProfileInput } from '@lucko/shared'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, usePathname } from 'expo-router'
import { useEffect } from 'react'
import { ME } from '@/constants/queryKeys'
import { api } from '@/lib/api'
import { authClient, TOO_MANY_ATTEMPTS } from '@/lib/auth'
import { forgetPush } from '@/lib/push'
import { ApiError, persistOptions, queryClient, unwrap } from '@/lib/queryClient'
import { disconnectRealtime } from '@/lib/realtime'

// * QUERIES

/** null sans session : un 401 est une réponse, pas une erreur (sinon chaque écran relançait /me en boucle, LKO-126). */
export const meQueryOptions = queryOptions({
  queryKey: [ME.GET],
  queryFn: () =>
    unwrap(api.GET('/me')).catch((error) => {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }),
})

/**
 * Joueur connecté (gardé entre deux lancements, voir lib/queryClient.ts) ; null s'il n'est pas connu.
 * `required` : écran réservé aux joueurs connectés, renvoie vers /auth sans session puis revient sur cet écran.
 * `replace` : l'écran protégé quitte l'historique (sinon le retour depuis /auth y renverrait), l'écran d'avant reste.
 */
export function useMeQuery({ required = false } = {}) {
  const { data, isSuccess, isFetching } = useQuery(meQueryOptions)
  const path = usePathname()
  // Pendant un chargement, le null en cache peut dater d'avant la connexion (LKO-187)
  const unauthenticated = isSuccess && data === null && !isFetching
  useEffect(() => {
    if (unauthenticated && required) router.replace({ pathname: '/auth', params: { next: path } })
  }, [unauthenticated, required, path])
  return data ?? null
}

/** Vrai quand l'API a répondu « pas de session » ; faux pendant le chargement (`useMeQuery` renvoie null dans les deux cas). */
export function useSignedOut() {
  const { data, isSuccess } = useQuery(meQueryOptions)
  return isSuccess && data === null
}

/**
 * Oublie le joueur connecté (changement de compte). `reset` et pas `remove` : une requête retirée du cache
 * n'est plus suivie par les écrans restés ouverts derrière /auth, qui gardaient l'état visiteur (LKO-207).
 */
export const forgetMe = () => void queryClient.resetQueries({ queryKey: [ME.GET] })

/**
 * Session ouverte : relit le joueur, et ce qui a été chargé en visiteur (inscriptions, lieux suivis…).
 * null si l'API ne répond pas : l'écran suivant réessaie.
 */
export async function loadSignedInMe() {
  void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== ME.GET })
  // Sans staleTime, le « pas de session » lu il y a moins de 30 s serait servi tel quel
  return queryClient.fetchQuery({ ...meQueryOptions, staleTime: 0 }).catch(() => null)
}

/** Déconnexion : téléphone oublié pour les push, session Better Auth fermée, cache vidé, retour à la connexion. */
export async function signOut() {
  await forgetPush().catch(() => undefined)
  await authClient.signOut().catch(() => undefined)
  disconnectRealtime()
  queryClient.clear()
  // Tout de suite : le cache n'est réécrit qu'une seconde après, une page rechargée entre-temps rouvrait le compte
  await persistOptions.persister.removeClient()
  // Pile vidée : fermer la connexion ne doit pas ramener sur un écran réservé aux joueurs connectés
  if (router.canDismiss()) router.dismissAll()
  router.replace({ pathname: '/auth', params: { signedOut: '1' } })
}

// * MUTATIONS

export function useMeMutations() {
  const client = useQueryClient()

  /** PATCH /me : seuls les champs envoyés changent. ApiError 409 si le pseudo est pris. */
  const updateProfile = useMutation({
    mutationKey: [ME.UPDATE],
    mutationFn: (body: UpdateProfileInput) => unwrap(api.PATCH('/me', { body })),
    onSuccess: (me) => client.setQueryData(meQueryOptions.queryKey, me),
  })

  /** Date de naissance après une première connexion Apple / Google / Discord. ApiError 403 : trop jeune, compte supprimé. */
  const setBirthDate = useMutation({
    mutationKey: [ME.SET_BIRTH_DATE],
    mutationFn: (birthDate: string) => unwrap(api.POST('/me/birth-date', { body: { birthDate } })),
    onSuccess: () => client.invalidateQueries({ queryKey: meQueryOptions.queryKey }),
  })

  /** Photo de profil analysée à l'envoi. ApiError 422 : refusée d'office, l'ancienne reste. */
  const setAvatar = useMutation({
    mutationKey: [ME.SET_AVATAR],
    mutationFn: (file: FormData) =>
      unwrap(api.POST('/me/avatar', { body: file as never, bodySerializer: (body) => body })),
    onSuccess: (me) => client.setQueryData(meQueryOptions.queryKey, me),
  })

  const deleteAccount = useMutation({
    mutationKey: [ME.DELETE],
    mutationFn: () => unwrap(api.DELETE('/me')),
    // Plus rien du compte supprimé ne doit rester en cache
    onSuccess: () => client.clear(),
  })

  /** Avertissement sécurité des rooms à domicile accepté (LKO-72). */
  const acceptHomeSafety = useMutation({
    mutationKey: [ME.ACCEPT_HOME_SAFETY],
    mutationFn: () =>
      unwrap(api.PUT('/me/home-safety', { body: { version: HOME_SAFETY_VERSION } })),
    onSuccess: (me) => client.setQueryData(meQueryOptions.queryKey, me),
  })

  /** Nouveau lien de confirmation de l'adresse e-mail (LKO-22), 3 par heure. */
  const resendVerification = useMutation({
    mutationKey: [ME.RESEND_VERIFICATION],
    mutationFn: async (email: string) => {
      const { error } = await authClient.sendVerificationEmail({ email })
      if (error)
        throw new Error(
          error.status === 429
            ? TOO_MANY_ATTEMPTS
            : 'Impossible d’envoyer l’e-mail pour l’instant. Réessaie.',
        )
    },
  })

  return {
    updateProfile,
    setBirthDate,
    setAvatar,
    deleteAccount,
    acceptHomeSafety,
    resendVerification,
  }
}
