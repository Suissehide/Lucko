import { MoreHorizontal } from 'lucide-react-native'
import { type ReactNode, useRef } from 'react'
import { Pressable, Text, View } from 'react-native'
import { IconButton } from '../atoms/IconButton'
import { useHover } from '../atoms/useHover'
import type { MenuAnchor } from '../organisms/ContextMenu'
import { border, colors, font, radius, transition } from '../tokens'

/**
 * Élément d'une file à traiter (back-office : signalement, lieu à valider, photo, jeu) :
 * titre et pastilles, ligne de contexte, texte, puis les actions. `onPress` ouvre le détail ;
 * `onMenu` ajoute un bouton « … » qui ouvre les actions secondaires à côté de lui.
 */
export function ReviewCard({
  left,
  title,
  tags,
  meta,
  body,
  actions,
  onPress,
  onMenu,
  children,
}: {
  left?: ReactNode
  title: string
  tags?: ReactNode
  /** Contexte en police mono : auteur, date, adresse. */
  meta?: string
  body?: string
  actions?: ReactNode
  onPress?: () => void
  onMenu?: (anchor: MenuAnchor) => void
  /** Contenu libre sous le texte (horaires, réglages). */
  children?: ReactNode
}) {
  const { hovered, hoverProps } = useHover()
  const menuButton = useRef<View>(null)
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
      <View style={{ flexDirection: 'row' }}>
        <Pressable
          role={onPress ? 'link' : undefined}
          aria-label={onPress ? title : undefined}
          disabled={!onPress}
          onPress={onPress}
          {...hoverProps}
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: 'row',
            gap: 12,
            padding: 14,
            backgroundColor: onPress && hovered ? colors.hover : 'transparent',
            ...transition(['background-color']),
          }}
        >
          {left}
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={{ ...font('body', 800), fontSize: 16, color: colors.ink }}>{title}</Text>
              {tags}
            </View>
            {meta ? (
              <Text style={{ ...font('mono', 400), fontSize: 12, color: colors.muted }}>
                {meta}
              </Text>
            ) : null}
            {body ? (
              <Text
                style={{ ...font('body', 400), fontSize: 14, lineHeight: 20, color: colors.ink }}
              >
                {body}
              </Text>
            ) : null}
            {children}
          </View>
        </Pressable>
        {onMenu ? (
          <View ref={menuButton} style={{ paddingTop: 10, paddingRight: 10 }}>
            <IconButton
              flat
              size={36}
              label={`Actions pour ${title}`}
              icon={<MoreHorizontal size={20} color={colors.ink} strokeWidth={2.5} />}
              onPress={() =>
                menuButton.current?.measureInWindow((x, y, width, height) =>
                  onMenu({ x, y, width, height }),
                )
              }
            />
          </View>
        ) : null}
      </View>
      {actions ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderTopWidth: border.thin,
            borderColor: colors.line,
          }}
        >
          {actions}
        </View>
      ) : null}
    </View>
  )
}
