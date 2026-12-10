import { SvgXml } from 'react-native-svg'
import { type VenuePinType, venuePinBox, venuePinSvg } from '../tokens/mapStyle'

/**
 * Repère d'un lieu, identique sur la carte, dans la liste et la légende (LKO-188) : couleur et icône
 * du type de lieu, badge vert ★ si partenaire.
 */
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
    <SvgXml
      xml={venuePinSvg({ type, partner, size })}
      width={box}
      height={box}
      aria-label={partner ? 'Lieu partenaire' : undefined}
      // Le cadre déborde du disque (badge) : le repère garde la place de son disque dans la ligne
      style={{ margin: (size - box) / 2 }}
    />
  )
}
