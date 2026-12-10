import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Typography } from '../atoms/Typography'
import { useHover } from '../atoms/useHover'
import { border, colors, font, sizes, transition } from '../tokens'

export function ListRow({
  left,
  eyebrow,
  title,
  subtitle,
  note,
  right,
  last,
  inset = 0,
  selected,
  onPress,
}: {
  left?: ReactNode
  /** Petit libellé au-dessus du titre (« Quand », « Prix »…). */
  eyebrow?: string
  title: string
  subtitle?: string
  note?: string
  right?: ReactNode
  last?: boolean
  inset?: number
  selected?: boolean
  onPress?: () => void
}) {
  const { hovered, hoverProps } = useHover()
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: sizes.rowComfort,
    paddingVertical: 10,
    paddingHorizontal: inset,
    borderBottomWidth: last ? 0 : border.thin,
    borderColor: colors.line,
    backgroundColor: selected
      ? colors.ratingSoft
      : onPress && hovered
        ? colors.hover
        : 'transparent',
    ...transition(['background-color']),
  } as const
  const content = (
    <>
      {left}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {eyebrow ? <Typography variant="label">{eyebrow}</Typography> : null}
        <Text numberOfLines={1} style={{ ...font('body', 800), fontSize: 15, color: colors.ink }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={{ ...font('body', 400), fontSize: 13, color: colors.muted }}
          >
            {subtitle}
          </Text>
        ) : null}
        {note ? (
          <Text style={{ ...font('body', 600), fontSize: 13, lineHeight: 18, color: colors.venue }}>
            {note}
          </Text>
        ) : null}
      </View>
      {right}
    </>
  )
  // Ligne sans action : simple View, pour que les boutons posés à droite (`right`) restent actifs
  // (un Pressable désactivé marque toute la ligne aria-disabled sur le web)
  if (!onPress) return <View style={style}>{content}</View>
  return (
    <Pressable
      onPress={onPress}
      role="button"
      aria-pressed={!!selected}
      {...hoverProps}
      style={style}
    >
      {content}
    </Pressable>
  )
}
