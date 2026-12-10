import { ActionTile } from '@lucko/design-system'
import { shareLink } from '@lucko/shared'
import { router } from 'expo-router'
import { BellRing, Globe, Navigation, Phone, Share2 } from 'lucide-react-native'
import { Linking, View } from 'react-native'
import { useShare } from '@/components/ShareButton'
import { openDirections } from '@/lib/navigation'
import { useMeQuery } from '@/queries/useMe'
import { useFollowVenue } from '@/queries/useVenueFollow'

/** Planche 22e : Itinéraire, Appeler, Site, Partager, Suivre en un tap (Appeler et Site seulement s'ils sont connus). */
export function VenueActions({
  venue,
}: {
  venue: {
    id: string
    slug: string
    name: string
    latitude: number
    longitude: number
    phone: string | null
    website: string | null
    following: boolean
  }
}) {
  const me = useMeQuery()
  const follow = useFollowVenue(venue)
  const { share, copied } = useShare(shareLink.venue(venue.slug), venue.name)
  const { phone, website } = venue
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <ActionTile
        primary
        icon={Navigation}
        label="Itinéraire"
        onPress={() => openDirections(venue)}
      />
      {phone ? (
        <ActionTile
          icon={Phone}
          label="Appeler"
          onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
        />
      ) : null}
      {website ? (
        <ActionTile
          icon={Globe}
          label="Site"
          onPress={() =>
            Linking.openURL(/^https?:\/\//.test(website) ? website : `https://${website}`)
          }
        />
      ) : null}
      <ActionTile icon={Share2} label={copied ? 'Copié' : 'Partager'} onPress={share} />
      <ActionTile
        icon={BellRing}
        label={venue.following ? 'Suivi' : 'Suivre'}
        active={venue.following}
        onPress={() => (me ? follow.mutate(!venue.following) : router.push('/auth'))}
      />
    </View>
  )
}
