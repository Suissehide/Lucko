import { Button } from '@lucko/design-system'
import { router } from 'expo-router'
import { BellPlus, BellRing } from 'lucide-react-native'
import { useMeQuery } from '@/queries/useMe'
import { useFollowVenue } from '@/queries/useVenueFollow'

/**
 * « Suivre » / « Suivi » sur la fiche lieu (LKO-63) : nouveaux événements et alertes « Remplir ce soir »
 * du lieu. Sans compte, mène à la connexion.
 */
export function FollowButton({
  venue,
  small,
}: {
  venue: { id: string; slug: string; following: boolean }
  small?: boolean
}) {
  const me = useMeQuery()
  const follow = useFollowVenue(venue)
  return (
    <Button
      small={small}
      kind={venue.following ? 'venue' : 'ghost'}
      icon={venue.following ? BellRing : BellPlus}
      label={venue.following ? 'Suivi' : 'Suivre'}
      onPress={() => (me ? follow.mutate(!venue.following) : router.push('/auth'))}
    />
  )
}
