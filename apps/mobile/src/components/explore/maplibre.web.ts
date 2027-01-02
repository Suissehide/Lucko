import 'maplibre-gl/dist/maplibre-gl.css'
import { mapStyle } from '@lucko/design-system'
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl'
import { type RefObject, useEffect, useState } from 'react'
import type { LngLat } from './mapLayers'

// Chargée à la première carte, hors du bundle d'entrée (~900 Ko).
// Build « CSP » : Metro transforme la build standard, dont le worker (recréé à partir de son propre
// code) ne démarre plus ; celui-ci est copié dans public/ à l'installation (script postinstall)
let maplibre: Promise<typeof import('maplibre-gl')> | undefined
const loadMapLibre = () => {
  maplibre ??= import('maplibre-gl/dist/maplibre-gl-csp').then(({ default: lib }) => {
    lib.setWorkerUrl('/maplibre-gl-csp-worker.js')
    return lib
  })
  return maplibre
}

/**
 * Carte MapLibre au style Lucko (LKO-122) dans `container`, renvoyée une fois le style chargé ; détruite
 * au démontage. Le centre initial seulement : la suite (lieu choisi, position) passe par `flyTo`.
 */
export function useMapLibre(
  container: RefObject<HTMLDivElement | null>,
  center: LngLat,
  zoom: number,
) {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: la carte est créée une seule fois
  useEffect(() => {
    let created: MapLibreMap | undefined
    let unmounted = false
    void loadMapLibre().then((maplibregl) => {
      if (unmounted || !container.current) return
      created = mount(maplibregl, container.current)
    })
    function mount(maplibregl: Awaited<ReturnType<typeof loadMapLibre>>, node: HTMLDivElement) {
      const instance = new maplibregl.Map({
        container: node,
        style: mapStyle as StyleSpecification,
        center: [center.lng, center.lat],
        zoom,
        attributionControl: { compact: true },
        // La molette fait défiler la page, pas la carte (LKO-131) : Ctrl / ⌘ + molette, ou deux doigts, pour la carte
        cooperativeGestures: true,
        locale: {
          'Map.Title': 'Carte',
          'NavigationControl.ZoomIn': 'Zoomer',
          'NavigationControl.ZoomOut': 'Dézoomer',
          'AttributionControl.ToggleAttribution': 'Afficher les sources de la carte',
          'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + molette pour zoomer sur la carte',
          'CooperativeGesturesHandler.MacHelpText': '⌘ + molette pour zoomer sur la carte',
          'CooperativeGesturesHandler.MobileHelpText': 'Deux doigts pour déplacer la carte',
        },
      })
      instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      instance.on('load', () => setMap(instance))
      // MapLibre déplie l'attribution compacte une fois les sources chargées et ne la replie qu'au premier drag
      const collapseAttribution = () => {
        const shown = instance.getContainer().querySelector('.maplibregl-compact-show')
        if (!shown) return
        shown.classList.remove('maplibregl-compact-show')
        instance.off('sourcedata', collapseAttribution)
      }
      instance.on('sourcedata', collapseAttribution)
      return instance
    }
    return () => {
      unmounted = true
      setMap(null)
      created?.remove()
    }
  }, [])
  return map
}
