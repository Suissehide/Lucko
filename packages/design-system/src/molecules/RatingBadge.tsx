import { Diamond } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { Typography } from '../atoms/Typography'
import { useHover } from '../atoms/useHover'
import { border, colors, font, radius } from '../tokens'

/**
 * LK : force par format TCG. Toujours jaune + losange, chiffres en Space Mono.
 * `label` (« LK Commander ») dit ce que mesure la pastille ; `onPress` mène aux classements (LKO-197).
 */
export function RatingBadge({
  value,
  label,
  reliability,
  large,
  onPress,
}: {
  value: string
  label?: string
  reliability?: number
  large?: boolean
  onPress?: () => void
}) {
  const { hovered, hoverProps } = useHover()
  const badge = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {label ? (
        <Text
          style={{
            ...font('body', 700),
            fontSize: large ? 14 : 12,
            color: colors.ink,
            textDecorationLine: onPress && hovered ? 'underline' : 'none',
          }}
        >
          {label}
        </Text>
      ) : null}
      <View
        aria-label={`${label ?? 'LK'} ${value}`}
        style={{
          backgroundColor: colors.rating,
          borderWidth: border.thin,
          borderColor: colors.ink,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: large ? 6 : 4,
          paddingVertical: large ? 4 : 2,
          paddingHorizontal: large ? 12 : 8,
        }}
      >
        <Diamond size={large ? 13 : 10} color={colors.ink} fill={colors.ink} />
        <Text style={{ ...font('mono', 700), fontSize: large ? 16 : 12, color: colors.ink }}>
          {value}
        </Text>
      </View>
      {reliability != null ? (
        <Typography variant="small">fiabilité {reliability} %</Typography>
      ) : null}
    </View>
  )
  return onPress ? (
    <Pressable role="link" onPress={onPress} {...hoverProps}>
      {badge}
    </Pressable>
  ) : (
    badge
  )
}
