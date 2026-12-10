import { Image } from 'react-native'
import { type VenuePinType, venuePinBox, venuePinSvg } from '../tokens/mapStyle'

/** Web : même épingle en image SVG, react-native-svg ne compile pas dans le site Next. */
export function VenuePin({
  type,
  partner,
  size = 22,
}: {
  type: VenuePinType
  partner?: boolean
  size?: number
}) {
  const box = venuePinBox(size)
  return (
    <Image
      source={{
        uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(venuePinSvg({ type, partner, size }))}`,
      }}
      aria-label={partner ? 'Lieu partenaire' : undefined}
      style={{ width: box, height: box, margin: (size - box) / 2 }}
    />
  )
}
