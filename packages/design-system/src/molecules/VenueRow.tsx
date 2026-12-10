import { Text, View } from 'react-native'
import { Tag } from '../atoms/Tag'
import { VenuePin } from '../atoms/VenuePin'
import { colors, font } from '../tokens'
import { ListRow } from './ListRow'

export function VenueRow({
  name,
  subtitle,
  distance,
  partner,
  pinColor = colors.white,
  perk,
  inset,
  last,
  selected,
  onPress,
}: {
  name: string
  subtitle: string
  distance: string
  partner?: boolean
  /** Couleur du type de lieu, la même que l'épingle de la carte (`venuePin.type`). */
  pinColor?: string
  perk?: string | null
  inset?: number
  last?: boolean
  /** Lieu choisi sur la carte : ligne mise en évidence */
  selected?: boolean
  onPress?: () => void
}) {
  return (
    <ListRow
      inset={inset}
      last={last}
      selected={selected}
      onPress={onPress}
      left={<VenuePin color={pinColor} partner={partner} />}
      title={name}
      subtitle={subtitle}
      note={perk ?? undefined}
      right={
        // Badge en toutes lettres : la couleur de la pastille seule ne suffit pas (accessibilité)
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          {partner ? <Tag label="Partenaire" variant="partner" /> : null}
          <Text style={{ ...font('mono', 700), fontSize: 13, color: colors.ink }}>{distance}</Text>
        </View>
      }
    />
  )
}
