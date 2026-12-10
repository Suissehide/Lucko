import type { LucideIcon } from 'lucide-react-native'
import { Pressable, Text } from 'react-native'
import { useHover } from '../atoms/useHover'
import { border, colors, font, radius, transition } from '../tokens'

/** Action en un tap de la fiche lieu (Itinéraire, Appeler…) : icône au-dessus du libellé, à poser en rangée. */
export function ActionTile({
  icon: Icon,
  label,
  primary,
  active,
  onPress,
}: {
  icon: LucideIcon
  label: string
  /** Fond rouge : l'action principale de la rangée. */
  primary?: boolean
  /** Fond vert : état activé (« Suivi »). */
  active?: boolean
  onPress: () => void
}) {
  const { hovered, hoverProps } = useHover()
  const bg = primary
    ? colors.room
    : active
      ? colors.venueSoft
      : hovered
        ? colors.hover
        : colors.white
  const fg = primary ? colors.white : colors.ink
  return (
    <Pressable
      role="button"
      aria-pressed={active}
      onPress={onPress}
      {...hoverProps}
      style={{
        flex: 1,
        alignItems: 'center',
        gap: 5,
        paddingVertical: 10,
        backgroundColor: bg,
        borderWidth: border.thin,
        borderColor: colors.ink,
        borderRadius: radius.field,
        opacity: primary && hovered ? 0.9 : 1,
        ...transition(['background-color', 'opacity']),
      }}
    >
      <Icon size={20} color={fg} strokeWidth={2.2} />
      <Text numberOfLines={1} style={{ ...font('body', 800), fontSize: 11, color: fg }}>
        {label}
      </Text>
    </Pressable>
  )
}
