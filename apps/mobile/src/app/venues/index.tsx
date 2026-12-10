import {
  Banner,
  Button,
  Chip,
  EmptyState,
  ListCard,
  PageTitle,
  ScreenHeader,
  SkeletonCard,
  space,
  Typography,
  VenueRow,
} from '@lucko/design-system'
import { PARTNER_TIE_METERS, RADIUS_KM } from '@lucko/shared'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { MapFrame } from '@/components/explore/MapFrame'
import { PlayerScreen } from '@/components/PlayerScreen'
import { useScrollToRow } from '@/hooks/useScrollToRow'
import { venueRowProps } from '@/lib/explore'
import { goBack, openVenue } from '@/lib/navigation'
import { useLocation } from '@/lib/useLocation'
import { venuesQueryOptions } from '@/queries/useExplore'
import { useMeQuery } from '@/queries/useMe'

const WIDE = 900

/**
 * Tous les lieux autour du joueur (B2, KWT-75) : carte et liste dans l'ordre de l'API (tri honnête :
 * la distance d'abord, les partenaires devant seulement à distance égale), badge partenaire.
 * Téléphone : carte plein écran, filtres par-dessus, bascule Carte / Liste dans l'en-tête (LKO-189).
 */
export default function VenuesScreen() {
  const wide = useWindowDimensions().width >= WIDE
  const me = useMeQuery()
  const { place, ready } = useLocation()
  const radiusKm = me?.searchRadiusKm ?? RADIUS_KM.default
  const venues = useQuery({ ...venuesQueryOptions(place.lat, place.lng, radiusKm), enabled: ready })
  const [openOnly, setOpenOnly] = useState(false)
  // `?venue=<slug>` (lien partagé, tests E2E) : le lieu est sélectionné dès le chargement
  const { venue: focus } = useLocalSearchParams<{ venue?: string }>()
  const [picked, setSelectedId] = useState<string | null | undefined>(undefined)
  const selectedId =
    picked === undefined ? (venues.data?.find((v) => v.slug === focus)?.id ?? null) : picked
  const [listView, setListView] = useState(false)
  const shown = (venues.data ?? []).filter((v) => !openOnly || v.openNow)
  const { scrollRef, rowProps } = useScrollToRow(selectedId)

  const filters = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Chip tall label="Tous" active={!openOnly} onPress={() => setOpenOnly(false)} />
      <Chip tall label="Ouverts maintenant" active={openOnly} onPress={() => setOpenOnly(true)} />
    </View>
  )
  const map = (
    <MapFrame
      height={wide ? 520 : 'fill'}
      center={place}
      venues={shown}
      openNow={openOnly}
      selectedId={selectedId}
      onSelect={setSelectedId}
      overlay={wide ? undefined : filters}
    />
  )
  const list = !venues.data ? (
    venues.isError ? (
      <Banner
        tone="err"
        message="Impossible de charger les lieux."
        action="Réessayer"
        onAction={() => void venues.refetch()}
      />
    ) : (
      <SkeletonCard />
    )
  ) : shown.length === 0 ? (
    <EmptyState
      dashed
      icon={<Typography variant="h2">◎</Typography>}
      title={openOnly ? 'Rien d’ouvert en ce moment' : 'Aucun lieu dans ton rayon'}
      text={
        openOnly
          ? 'Affiche tous les lieux pour voir leurs horaires.'
          : `Agrandis ton rayon de recherche (${radiusKm} km) dans ton profil.`
      }
    />
  ) : (
    // Jusqu'à 300 lieux : la liste défile dans son cadre, à hauteur de la carte sur grand écran
    <ListCard maxHeight={wide ? 430 : undefined} scrollRef={scrollRef}>
      {shown.map((v, i) => {
        const props = venueRowProps(v)
        return (
          <View key={v.id} {...rowProps(v.id)}>
            <VenueRow
              {...props}
              perk={wide ? props.perk : null}
              inset={wide ? 16 : 14}
              last={i === shown.length - 1}
              selected={v.id === selectedId}
              onPress={() => openVenue(v.slug)}
            />
          </View>
        )
      })}
    </ListCard>
  )
  const note = (
    <Typography variant="small">
      À {radiusKm} km autour de toi, classés par distance par tranches de {PARTNER_TIE_METERS} m :
      dans une même tranche, les lieux partenaires d’abord.
    </Typography>
  )

  if (!wide) {
    return (
      <PlayerScreen
        tab="explorer"
        wide={false}
        pushed
        scroll={listView}
        header={
          <ScreenHeader
            title="Lieux"
            onBack={goBack}
            right={
              <Button
                small
                kind="ghost"
                label={listView ? 'Carte' : 'Liste'}
                onPress={() => setListView(!listView)}
              />
            }
          />
        }
      >
        {listView ? (
          <>
            {filters}
            {note}
            {list}
          </>
        ) : (
          // Bord à bord : la carte annule les marges du contenu de l'écran
          <View
            style={{ flex: 1, marginHorizontal: -space.screen, marginTop: -4, marginBottom: -16 }}
          >
            {map}
          </View>
        )}
      </PlayerScreen>
    )
  }

  return (
    <PlayerScreen
      tab="explorer"
      wide
      pushed
      header={<ScreenHeader title="Lieux" onBack={goBack} />}
    >
      <PageTitle title="Où jouer" />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 32 }}>
        <View style={{ flex: 6, minWidth: 0 }}>{map}</View>
        <View style={{ flex: 5, minWidth: 0, gap: 14 }}>
          {filters}
          {note}
          {list}
        </View>
      </View>
    </PlayerScreen>
  )
}
