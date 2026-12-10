import {
  Button,
  border,
  colors,
  IconButton,
  MapLegend,
  radius,
  VenuePreviewCard,
} from '@lucko/design-system'
import type { VenueListItem } from '@lucko/shared'
import { useQuery } from '@tanstack/react-query'
import { Maximize2 } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { View } from 'react-native'
import { venuePreviewProps } from '@/lib/explore'
import { openDirections, openVenue } from '@/lib/navigation'
import type { Place } from '@/lib/useLocation'
import { mapVenuesQueryOptions } from '@/queries/useExplore'
import { ExploreMap } from './ExploreMap'
import { MAP_LEGEND } from './mapLayers'
import { type MapBounds, mergePins, openingFrame, pinsArea } from './mapPins'

/**
 * Carte des lieux dans son cadre (accueil, liste des lieux) : les lieux de la liste, plus tous ceux de
 * la zone affichée (LKO-122), regroupés quand on dézoome, avec la légende repliable des épingles.
 * Tap sur une épingle : aperçu du lieu en bas de la carte (LKO-186). `openNow` : seulement les lieux
 * ouverts. `height="fill"` : la carte prend toute la place (vue carte des Lieux, LKO-189), `overlay`
 * se pose par-dessus en haut (filtres) ; `onExpand` : bouton pour ouvrir cette vue.
 */
export function MapFrame({
  height,
  venues,
  openNow = false,
  overlay,
  onExpand,
  ...map
}: {
  height: number | 'fill'
  center: Place
  venues: VenueListItem[]
  openNow?: boolean
  overlay?: ReactNode
  onExpand?: () => void
  selectedId: string | null
  onSelect: (id: string | null) => void
}) {
  const [bounds, setBounds] = useState<MapBounds | null>(null)
  const area = useQuery(mapVenuesQueryOptions(pinsArea(bounds), openNow))
  const pins = mergePins(venues, area.data ?? [])
  const selected = pins.find((p) => p.id === map.selectedId)
  const fill = height === 'fill'

  return (
    <View style={fill ? { flex: 1 } : { gap: 8 }}>
      <View
        testID="explore-map"
        style={{
          ...(fill ? { flex: 1 } : { height }),
          borderWidth: fill ? 0 : border.base,
          borderColor: colors.ink,
          borderRadius: fill ? 0 : radius.card,
          overflow: 'hidden',
          backgroundColor: colors.creamDark,
        }}
      >
        <ExploreMap
          {...map}
          venues={pins}
          frame={openingFrame(map.center, venues)}
          onBoundsChange={setBounds}
        />
        {overlay || onExpand ? (
          // À gauche : les boutons de zoom du web sont en haut à droite
          <View
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              right: 52,
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 8,
              pointerEvents: 'box-none',
            }}
          >
            {onExpand ? (
              <IconButton
                icon={<Maximize2 size={18} color={colors.ink} />}
                label="Agrandir la carte"
                onPress={onExpand}
              />
            ) : null}
            {overlay}
          </View>
        ) : null}
        {selected ? (
          <View style={{ position: 'absolute', left: 10, right: 14, bottom: 34 }}>
            <VenuePreviewCard
              {...venuePreviewProps(
                selected,
                venues.find((v) => v.id === selected.id),
                map.center,
              )}
              onClose={() => map.onSelect(null)}
              actions={
                <>
                  <View style={{ flex: 1 }}>
                    <Button small label="Voir le lieu" onPress={() => openVenue(selected.slug)} />
                  </View>
                  <Button
                    small
                    kind="ghost"
                    label="Itinéraire"
                    onPress={() => openDirections(selected)}
                  />
                </>
              }
            />
          </View>
        ) : null}
      </View>
      {fill ? null : <MapLegend items={MAP_LEGEND} collapsible />}
    </View>
  )
}
