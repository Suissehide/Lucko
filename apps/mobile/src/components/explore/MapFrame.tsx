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
import { LocateFixed, Maximize2 } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { View } from 'react-native'
import { venuePreviewProps } from '@/lib/explore'
import { openDirections, openVenue } from '@/lib/navigation'
import type { Place } from '@/lib/useLocation'
import { mapVenuesQueryOptions } from '@/queries/useExplore'
import { ExploreMap } from './ExploreMap'
import { MAP_LEGEND } from './mapLayers'
import { type MapBounds, type MapPin, mergePins, openingFrame, pinsArea } from './mapPins'

/**
 * Carte des lieux dans son cadre (accueil, liste des lieux) : les lieux de la liste, plus tous ceux de
 * la zone affichée (LKO-122), regroupés quand on dézoome, avec la légende repliable des épingles.
 * Tap sur une épingle : aperçu du lieu en bas de la carte (LKO-186). `openNow` : seulement les lieux
 * ouverts. `height="fill"` : la carte prend toute la place (vue carte des Lieux, LKO-189), `overlay`
 * se pose par-dessus en haut (filtres) ; `onExpand` : bouton pour ouvrir cette vue. `bubble` (desktop,
 * maquette 21a) : aperçu en bulle au-dessus de l'épingle, légende et bouton ◎ sur la carte.
 */
export function MapFrame({
  height,
  venues,
  openNow = false,
  overlay,
  onExpand,
  bubble = false,
  filter,
  onBoundsChange,
  ...map
}: {
  height: number | 'fill'
  center: Place
  venues: VenueListItem[]
  openNow?: boolean
  overlay?: ReactNode
  onExpand?: () => void
  bubble?: boolean
  /** Épingles gardées (filtres et recherche de la page). */
  filter?: (pin: MapPin) => boolean
  onBoundsChange?: (bounds: MapBounds) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
}) {
  const [bounds, setBounds] = useState<MapBounds | null>(null)
  const [recenter, setRecenter] = useState(0)
  const area = useQuery(mapVenuesQueryOptions(pinsArea(bounds), openNow))
  const merged = mergePins(venues, area.data ?? [])
  const pins = filter ? merged.filter(filter) : merged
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
          recenter={recenter}
          onBoundsChange={(b) => {
            setBounds(b)
            onBoundsChange?.(b)
          }}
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
        {bubble ? (
          <>
            {/* Sous les boutons de zoom de MapLibre */}
            <View style={{ position: 'absolute', top: 78, right: 10 }}>
              <IconButton
                icon={<LocateFixed size={18} color={colors.ink} />}
                label="Revenir sur ma position"
                onPress={() => setRecenter(recenter + 1)}
              />
            </View>
            {pins.length ? (
              <View
                style={{
                  position: 'absolute',
                  left: 16,
                  bottom: 28,
                  maxWidth: 560,
                  backgroundColor: colors.white,
                  borderWidth: border.base,
                  borderColor: colors.ink,
                  borderRadius: radius.card,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <MapLegend items={MAP_LEGEND} collapsible />
              </View>
            ) : null}
          </>
        ) : null}
        {selected ? (
          <View
            style={
              bubble
                ? // Le lieu choisi est recentré : la bulle se pose au-dessus du centre de la carte
                  {
                    position: 'absolute',
                    left: '50%',
                    bottom: '50%',
                    width: 340,
                    marginLeft: -170,
                    marginBottom: 30,
                  }
                : { position: 'absolute', left: 10, right: 14, bottom: 34 }
            }
          >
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
      {fill || !pins.length ? null : <MapLegend items={MAP_LEGEND} collapsible />}
    </View>
  )
}
