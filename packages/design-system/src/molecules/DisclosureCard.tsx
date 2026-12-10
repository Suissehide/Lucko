import { Minus, Plus } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useHover } from '../atoms/useHover'
import { border, colors, font, radius, transition } from '../tokens'

/** Carte repliable : en-tête titre et sous-titre, contenu affiché au tap (replié par défaut). */
export function DisclosureCard({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle?: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const { hovered, hoverProps } = useHover()
  const Icon = open ? Minus : Plus
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderWidth: border.base,
        borderColor: colors.ink,
        borderRadius: radius.card,
        overflow: 'hidden',
      }}
    >
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        {...hoverProps}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 13,
          paddingHorizontal: 16,
          backgroundColor: hovered ? colors.creamPale : colors.hover,
          ...transition(['background-color']),
        }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ ...font('body', 800), fontSize: 15, color: colors.ink }}>{title}</Text>
          {subtitle ? (
            <Text style={{ ...font('body', 400), fontSize: 13, color: colors.muted }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Icon size={18} color={colors.ink} strokeWidth={2.5} />
      </Pressable>
      {open ? (
        <View style={{ borderTopWidth: border.thin, borderColor: colors.line }}>{children}</View>
      ) : null}
    </View>
  )
}
