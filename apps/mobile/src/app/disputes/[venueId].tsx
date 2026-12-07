import { Banner, PageTitle } from '@lucko/design-system'
import { useLocalSearchParams } from 'expo-router'
import { ResultDisputeList } from '@/components/rooms/ResultDisputeList'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { useMeQuery } from '@/queries/useMe'

/** Résultats contestés des rooms d'un lieu partenaire (LKO-83) : le staff tranche, décision tracée. */
export default function VenueDisputesScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const me = useMeQuery({ required: true })
  const venue = me?.venues.find((v) => v.id === venueId)

  return (
    <VenueScreen venueId={venueId} section="disputes">
      <PageTitle eyebrow={venue?.name ?? 'Mon lieu'} title="Résultats contestés" />
      {me && !venue?.isPartner ? (
        <Banner tone="err" message="Réservé au staff d’un lieu partenaire." />
      ) : (
        <ResultDisputeList venueId={venueId} />
      )}
    </VenueScreen>
  )
}
