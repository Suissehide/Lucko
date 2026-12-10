import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Typography } from '../atoms/Typography'
import { useHover } from '../atoms/useHover'
import { VenuePin } from '../atoms/VenuePin'
import { colors } from '../tokens'
import type { VenuePinType } from '../tokens/mapStyle'

/**
 * Légende d'une carte : le repère de chaque type d'épingle ; `partner` = badge partenaire.
 * `collapsible` : repliée derrière un bouton « Légende » (LKO-188).
 */
export function MapLegend({
  items,
  collapsible,
}: {
  items: { label: string; type: VenuePinType; partner?: boolean }[]
  collapsible?: boolean
}) {
  const [open, setOpen] = useState(!collapsible)
  const { hovered, hoverProps } = useHover()
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <View style={{ gap: 6 }}>
      {collapsible ? (
        <Pressable
          role="button"
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}
          {...hoverProps}
        >
          <Typography
            variant="small"
            weight={700}
            style={hovered ? { textDecorationLine: 'underline' } : null}
          >
            {open ? 'Masquer la légende' : 'Légende'}
          </Typography>
          <Chevron size={14} color={colors.ink} />
        </Pressable>
      ) : null}
      {open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
          {items.map((item) => (
            <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <VenuePin type={item.type} partner={item.partner} size={18} />
              <Typography variant="small">{item.label}</Typography>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
