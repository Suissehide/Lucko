import { colors } from './index'

/**
 * Style de carte « Plateau pop » (LKO-122) : spécification de style MapLibre sur les tuiles vectorielles
 * OpenFreeMap (schéma OpenMapTiles, sans clé). Même objet pour le web (maplibre-gl) et le mobile
 * (maplibre-react-native). Pas de points d'intérêt : les seules épingles sont les lieux Lucko. Pas de
 * couche `park` non plus : elle couvre les espaces protégés (tout le centre UNESCO de Bordeaux) ; les
 * jardins sont dans `landcover`.
 */
const FONT = ['Noto Sans Regular']
const FONT_BOLD = ['Noto Sans Bold']
const water = colors.eventSoft
const green = colors.venueSoft
const road = colors.white
const roadEdge = colors.line

/** Largeur d'une route selon le zoom (exponentielle, comme les styles OpenMapTiles). */
const width = (z12: number, z18: number) => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  12,
  z12,
  18,
  z18,
]

const roadClass = (...classes: string[]) => ['match', ['get', 'class'], classes, true, false]

const roads = (
  id: string,
  classes: string[],
  { fill, edge, z12, z18 }: { fill: string; edge: string; z12: number; z18: number },
) => [
  {
    id: `${id}-edge`,
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'transportation',
    filter: roadClass(...classes),
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': edge, 'line-width': width(z12 + 1, z18 + 3) },
  },
  {
    id,
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'transportation',
    filter: roadClass(...classes),
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': fill, 'line-width': width(z12, z18) },
  },
]

export const mapStyle = {
  version: 8,
  name: 'Lucko',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': colors.cream } },
    {
      id: 'landuse',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['match', ['get', 'class'], ['residential', 'suburb', 'neighbourhood'], true, false],
      paint: { 'fill-color': colors.creamDark },
    },
    {
      id: 'green',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['match', ['get', 'class'], ['grass', 'wood', 'farmland'], true, false],
      paint: { 'fill-color': green, 'fill-opacity': 0.7 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: { 'fill-color': water },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      paint: { 'line-color': water, 'line-width': width(1, 4) },
    },
    {
      id: 'building',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 14,
      paint: { 'fill-color': colors.creamPale, 'fill-outline-color': colors.line },
    },
    {
      id: 'rail',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: roadClass('rail', 'transit'),
      paint: { 'line-color': colors.inactive, 'line-width': 1, 'line-dasharray': [3, 3] },
    },
    ...roads('minor', ['minor', 'service', 'track'], {
      fill: road,
      edge: roadEdge,
      z12: 0.5,
      z18: 10,
    }),
    ...roads('main', ['primary', 'secondary', 'tertiary', 'trunk'], {
      fill: road,
      edge: colors.muted,
      z12: 1.5,
      z18: 16,
    }),
    ...roads('motorway', ['motorway'], {
      fill: colors.ratingSoft,
      edge: colors.ink,
      z12: 2,
      z18: 18,
    }),
    {
      id: 'boundary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['<=', ['get', 'admin_level'], 4],
      paint: { 'line-color': colors.inactive, 'line-width': 1, 'line-dasharray': [4, 2] },
    },
    {
      id: 'water-name',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 12 },
      paint: { 'text-color': colors.event, 'text-halo-color': colors.white, 'text-halo-width': 1 },
    },
    {
      id: 'road-name',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
      minzoom: 14,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 11,
      },
      paint: {
        'text-color': colors.muted,
        'text-halo-color': colors.white,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'place',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: [
        'match',
        ['get', 'class'],
        ['city', 'town', 'village', 'suburb', 'quarter', 'neighbourhood'],
        true,
        false,
      ],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT_BOLD,
        'text-size': ['match', ['get', 'class'], ['city', 'town'], 15, 12],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.05,
      },
      paint: { 'text-color': colors.ink, 'text-halo-color': colors.cream, 'text-halo-width': 2 },
    },
  ],
}

// Couleurs propres aux épingles (pas de couleur de contenu dédiée dans le design system). Le bleu
// `colors.event` reste réservé à la position du joueur, comme sur toutes les cartes.
const gameBar = '#8C5AD8'
const play = '#1F9AAA'

/**
 * Remplissage des épingles de lieu par type (carte, `VenuePin`, `MapLegend`), avec l'icône Lucide du type
 * dedans (LKO-188). Le partenaire porte un badge vert ★ ; le lieu choisi garde sa couleur, agrandi avec
 * un double contour blanc et noir.
 */
export const venuePin = {
  type: {
    GAME_BAR: gameBar,
    TCG_SHOP: colors.rating,
    CAFE: colors.white,
    LUDOTHEQUE: play,
    ASSOCIATION: play,
    BAR: colors.inactive,
    OTHER: colors.inactive,
  },
  partnerRing: colors.venue,
} as const

export type VenuePinType = keyof typeof venuePin.type

// Tracés Lucide (24 × 24) : dice-5, copy, coffee, library, users, beer, map-pin
const PIN_ICONS: Record<VenuePinType, string> = {
  GAME_BAR:
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M16 8h.01M8 8h.01M8 16h.01M16 16h.01M12 12h.01"/>',
  TCG_SHOP:
    '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  CAFE: '<path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  LUDOTHEQUE: '<path d="m16 6 4 14M12 6v14M8 8v12M4 4v16"/>',
  ASSOCIATION:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  BAR: '<path d="M17 11h1a3 3 0 0 1 0 6h-1M9 12v6M13 12v6M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5ZM5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/>',
  OTHER:
    '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
}
const STAR =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z'
const ON_DARK: VenuePinType[] = ['GAME_BAR', 'LUDOTHEQUE', 'ASSOCIATION']

/**
 * Épingle en SVG, la même pour la liste (`VenuePin`) et la carte web (image MapLibre). `size` : diamètre
 * du disque ; le cadre ajoute la place du badge et du contour, centré sur le disque.
 */
export function venuePinSvg({
  type,
  partner,
  selected,
  size,
}: {
  type: VenuePinType
  partner?: boolean
  selected?: boolean
  size: number
}) {
  const box = venuePinBox(size)
  const c = box / 2
  const r = size / 2
  const icon = size * 0.56
  const stroke = ON_DARK.includes(type) ? colors.white : colors.ink
  const badge = size * 0.24
  const bx = c + r * 0.72
  const by = c - r * 0.72
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">${
    selected
      ? `<circle cx="${c}" cy="${c}" r="${r + 4}" fill="${colors.ink}"/><circle cx="${c}" cy="${c}" r="${r + 2}" fill="${colors.white}"/>`
      : ''
  }<circle cx="${c}" cy="${c}" r="${r - 0.75}" fill="${venuePin.type[type]}" stroke="${colors.ink}" stroke-width="1.5"/><g transform="translate(${c - icon / 2} ${c - icon / 2}) scale(${icon / 24})" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${PIN_ICONS[type]}</g>${
    partner
      ? `<circle cx="${bx}" cy="${by}" r="${badge}" fill="${venuePin.partnerRing}" stroke="${colors.white}" stroke-width="1.5"/><path transform="translate(${bx - badge * 0.62} ${by - badge * 0.62}) scale(${(badge * 1.24) / 24})" d="${STAR}" fill="${colors.white}"/>`
      : ''
  }</svg>`
}

/** Côté du cadre de `venuePinSvg` pour un disque de `size`. */
export const venuePinBox = (size: number) => Math.ceil(size * 1.5 + 8)
