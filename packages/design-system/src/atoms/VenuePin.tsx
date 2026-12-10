import { View } from 'react-native'
import { border, colors } from '../tokens'

/**
 * Repère d'un lieu, identique sur la carte, dans la liste et la légende (LKO-188) :
 * couleur du type de lieu, anneau vert épais si partenaire.
 */
export function VenuePin({
  color,
  partner,
  size = 12,
}: {
  color: string
  partner?: boolean
  size?: number
}) {
  return (
    <View
      aria-label={partner ? 'Lieu partenaire' : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: partner ? 3 : border.thin,
        borderColor: partner ? colors.venue : colors.ink,
        backgroundColor: color,
      }}
    />
  )
}
