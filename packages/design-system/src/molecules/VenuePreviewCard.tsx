import { X } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { IconButton } from '../atoms/IconButton'
import { Raised } from '../atoms/Raised'
import { Tag } from '../atoms/Tag'
import { Typography } from '../atoms/Typography'
import { VenuePin } from '../atoms/VenuePin'
import { border, colors, font, radius, sizes } from '../tokens'
import type { VenuePinType } from '../tokens/mapStyle'

/**
 * Aperçu d'un lieu au tap sur son épingle (LKO-186), posé en bas de la carte comme Google Maps :
 * repère, nom, type et horaire, distance, une ligne d'info (prochaine soirée) et les actions.
 */
export function VenuePreviewCard({
  name,
  subtitle,
  distance,
  partner,
  pinType,
  note,
  actions,
  onClose,
}: {
  name: string
  /** Type de lieu, « jusqu'à 1 h »… */
  subtitle: string
  distance?: string | null
  partner?: boolean
  pinType: VenuePinType
  note?: string | null
  /** Boutons (Voir le lieu, Itinéraire). */
  actions: ReactNode
  onClose: () => void
}) {
  return (
    <Raised r={radius.card}>
      <View
        style={{
          backgroundColor: colors.white,
          borderWidth: border.base,
          borderColor: colors.ink,
          borderRadius: radius.card,
          padding: 14,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ paddingTop: 2 }}>
            <VenuePin type={pinType} partner={partner} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Typography variant="title" numberOfLines={2}>
              {name}
            </Typography>
            <Typography variant="small">{subtitle}</Typography>
          </View>
          <IconButton
            icon={<X size={18} color={colors.ink} />}
            label="Fermer l'aperçu"
            size={sizes.iconBtnSm}
            onPress={onClose}
          />
        </View>
        {partner || distance || note ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {partner ? <Tag label="Partenaire" variant="partner" /> : null}
            {distance ? (
              <Text style={{ ...font('mono', 700), fontSize: 13, color: colors.ink }}>
                {distance}
              </Text>
            ) : null}
            {note ? <Typography variant="small">{note}</Typography> : null}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>{actions}</View>
      </View>
    </Raised>
  )
}
