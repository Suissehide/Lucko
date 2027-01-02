import { Banner } from '@lucko/design-system'
import { useQuery } from '@tanstack/react-query'
import { meQueryOptions, useMeMutations } from '@/queries/useMe'

/** Adresse à confirmer avant de créer une room ou d'écrire (LKO-22) ; rien si elle l'est déjà. */
export function VerifyEmailBanner() {
  // Le lien s'ouvre souvent ailleurs (autre onglet, autre appareil) : le bandeau disparaît tout seul
  const { data: me } = useQuery({ ...meQueryOptions, refetchInterval: 10_000 })
  const { resendVerification } = useMeMutations()
  if (me?.emailVerified !== false) return null
  if (resendVerification.isSuccess)
    return (
      <Banner
        tone="ok"
        message={`Lien envoyé à ${me.email}. Pense à regarder tes spams.`}
        onClose={resendVerification.reset}
      />
    )
  return (
    <Banner
      tone={resendVerification.isError ? 'err' : 'warn'}
      message={
        resendVerification.error?.message ??
        `Confirme ton adresse ${me.email} pour créer une room ou écrire dans un chat.`
      }
      action="Recevoir le lien"
      onAction={() => resendVerification.mutate(me.email)}
    />
  )
}
