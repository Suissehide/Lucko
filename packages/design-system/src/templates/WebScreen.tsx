import type { ReactNode } from 'react'
import { ScrollView, type StyleProp, View, type ViewStyle } from 'react-native'
import { SITE_URL, SiteFooter } from '../organisms/SiteFooter'
import { colors, space } from '../tokens'

export function WebScreen({
  nav,
  children,
  siteFooter = true,
  fullBleed,
  contentStyle,
}: {
  nav: ReactNode
  children: ReactNode
  /** Pied de page du site, pleine largeur après le contenu ; `false` sur les parcours (auth…). */
  siteFooter?: boolean
  /** Contenu bord à bord sur toute la hauteur, sans défilement ni pied de page (carte plein écran). */
  fullBleed?: boolean
  contentStyle?: StyleProp<ViewStyle>
}) {
  if (fullBleed)
    return (
      <View style={{ flex: 1, backgroundColor: colors.cream }}>
        {nav}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    )
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      {nav}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View
          style={[
            {
              flexGrow: 1,
              width: '100%',
              maxWidth: 1200,
              alignSelf: 'center',
              paddingHorizontal: space.page,
              paddingTop: 48,
              paddingBottom: 72,
              gap: 32,
            },
            contentStyle,
          ]}
        >
          {children}
        </View>
        {siteFooter ? <SiteFooter siteUrl={SITE_URL} /> : null}
      </ScrollView>
    </View>
  )
}
