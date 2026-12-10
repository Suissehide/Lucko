import { type VenuePinType, venuePin, venuePinSvg } from '@lucko/design-system'
import type { AddLayerObject, GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import type { Place } from '@/lib/useLocation'
import {
  CLUSTER,
  clusterCountLayer,
  clusterLayer,
  EMPTY,
  type LngLat,
  meHaloLayer,
  meLayer,
  PIN_SIZE,
  point,
  venueIconLayer,
  venueLabelLayer,
  venueSelectedLabelLayer,
  venuesGeoJSON,
} from './mapLayers'
import { useMapLibre } from './maplibre.web'
import type { MapBounds, MapPin } from './mapPins'

/**
 * Carte des lieux sur le web (LKO-122) : MapLibre au style Lucko, épingles regroupées quand on dézoome.
 * Noms sous les épingles, aperçu du lieu touché (LKO-186) ; `onSelect(null)` au tap à côté.
 * `onBoundsChange` à chaque fin de déplacement.
 */
export function ExploreMap({
  center,
  venues,
  selectedId,
  onSelect,
  onBoundsChange,
  frame,
  recenter = 0,
}: {
  center: Place
  venues: MapPin[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onBoundsChange?: (bounds: MapBounds) => void
  /** Cadre d'ouverture (joueur et lieux les plus proches), appliqué une fois. */
  frame?: MapBounds | null
  /** Incrémenté par le bouton ◎ : la carte revient sur le joueur. */
  recenter?: number
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useMapLibre(container, center, 14)
  // Les gestionnaires posés une fois lisent toujours les derniers rappels
  const handlers = useRef({ onSelect, onBoundsChange })
  handlers.current = { onSelect, onBoundsChange }
  // Les images des épingles se chargent avant les couches : leur pose reprend les dernières données
  const latest = useRef({ venues, selectedId, center })
  latest.current = { venues, selectedId, center }

  // biome-ignore lint/correctness/useExhaustiveDependencies: les couches sont posées une fois par carte, `setup` lit `latest`
  useEffect(() => {
    if (!map) return
    let live = true
    void addPinImages(map).then(() => live && setup(map))
    return () => {
      live = false
    }
  }, [map])

  function setup(map: MapLibreMap) {
    map.addSource('me', { type: 'geojson', data: EMPTY })
    map.addSource('venues', { type: 'geojson', data: EMPTY, ...CLUSTER })
    map.addLayer({ ...meHaloLayer, source: 'me' } as AddLayerObject)
    map.addLayer({ ...meLayer, source: 'me' } as AddLayerObject)
    for (const layer of [
      clusterLayer,
      clusterCountLayer,
      venueIconLayer,
      // Le nom du lieu choisi passe dans la couche blanc sur noir
      {
        ...venueLabelLayer,
        filter: ['all', ['!', ['has', 'point_count']], ['!', ['get', 'selected']]],
        layout: { ...venueLabelLayer.layout, 'text-offset': [0, 1.4] },
      },
      venueSelectedLabelLayer,
    ])
      map.addLayer({ ...layer, source: 'venues' } as AddLayerObject)

    const pointer = () => {
      map.getCanvas().style.cursor = 'pointer'
    }
    const leave = () => {
      map.getCanvas().style.cursor = ''
    }
    for (const layer of ['venue', 'clusters']) {
      map.on('mouseenter', layer, pointer)
      map.on('mouseleave', layer, leave)
    }
    map.on('click', (e) => {
      const [feature] = map.queryRenderedFeatures(e.point, { layers: ['venue', 'clusters'] })
      const id = feature?.properties.id
      // Tap à côté d'une épingle : l'aperçu se ferme
      if (!feature) handlers.current.onSelect(null)
      else if (typeof id === 'string') handlers.current.onSelect(id)
    })
    map.on('click', 'clusters', async (e) => {
      const feature = e.features?.[0]
      if (feature?.geometry.type !== 'Point') return
      const source = map.getSource<GeoJSONSource>('venues')
      const zoom = await source?.getClusterExpansionZoom(Number(feature.properties.cluster_id))
      map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom })
    })
    const bounds = () => {
      const b = map.getBounds()
      handlers.current.onBoundsChange?.({
        west: b.getWest(),
        south: b.getSouth(),
        east: b.getEast(),
        north: b.getNorth(),
      })
    }
    map.on('moveend', bounds)
    bounds()
    map
      .getSource<GeoJSONSource>('venues')
      ?.setData(venuesGeoJSON(latest.current.venues, latest.current.selectedId))
    map.getSource<GeoJSONSource>('me')?.setData(point(latest.current.center))
  }

  const { lat: meLat, lng: meLng } = center
  useEffect(() => {
    map?.getSource<GeoJSONSource>('me')?.setData(point({ lat: meLat, lng: meLng }))
  }, [map, meLat, meLng])

  useEffect(() => {
    map?.getSource<GeoJSONSource>('venues')?.setData(venuesGeoJSON(venues, selectedId))
  }, [map, venues, selectedId])

  // Une seule fois, dès que la liste arrive : ensuite, la carte reste là où le joueur la déplace
  const framed = useRef(false)
  useEffect(() => {
    if (!map || !frame || framed.current) return
    framed.current = true
    map.fitBounds(
      [
        [frame.west, frame.south],
        [frame.east, frame.north],
      ],
      { padding: 40, maxZoom: 15, duration: 0 },
    )
  }, [map, frame])

  // Lieu touché : recentré sans changer le zoom (l'épingle était déjà visible)
  const selected = venues.find((v) => v.id === selectedId)
  const target: LngLat | null = selected
    ? { lat: selected.latitude, lng: selected.longitude }
    : null
  const lat = target?.lat
  const lng = target?.lng
  useEffect(() => {
    if (!map || lat === undefined || lng === undefined) return
    map.easeTo({ center: [lng, lat], duration: 400 })
  }, [map, lat, lng])

  useEffect(() => {
    if (!map || !recenter) return
    map.easeTo({ center: [meLng, meLat], zoom: 14, duration: 400 })
  }, [map, recenter, meLat, meLng])

  return <div ref={container} style={{ width: '100%', height: '100%' }} />
}

/** Une image par type, partenaire ou non, choisi ou non : `<type>[-p][-s]` (voir `venueIconLayer`). */
function addPinImages(map: MapLibreMap) {
  const types = Object.keys(venuePin.type) as VenuePinType[]
  return Promise.all(
    types.flatMap((type) =>
      [false, true].flatMap((partner) =>
        [false, true].map(async (selected) => {
          const img = new Image()
          // Dessinée au double pour rester nette sur écran haute densité
          const size = 2 * (selected ? PIN_SIZE.selected : PIN_SIZE.base)
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(venuePinSvg({ type, partner, selected, size }))}`
          await img.decode()
          const id = `${type}${partner ? '-p' : ''}${selected ? '-s' : ''}`
          if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 })
        }),
      ),
    ),
  )
}
