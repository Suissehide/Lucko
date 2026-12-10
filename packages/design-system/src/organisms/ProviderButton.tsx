import { Pressable, Text, View } from 'react-native'
import { useHover } from '../atoms/useHover'
import { border, colors, font, motion, radius, transition } from '../tokens'
import { AppleGlyph, DiscordGlyph, GoogleGlyph } from './BrandGlyphs'

export type Provider = 'apple' | 'google' | 'discord'

const LABELS: Record<Provider, string> = {
  apple: 'Continuer avec Apple',
  google: 'Continuer avec Google',
  discord: 'Continuer avec Discord',
}

/**
 * Connexion Apple / Google / Discord (LKO-190) : logo officiel, casse normale, même taille pour tous et
 * sans ombre, comme le demandent les chartes d'Apple et de Google. Apple en noir, les autres en blanc.
 */
export function ProviderButton({ provider, onPress }: { provider: Provider; onPress: () => void }) {
  const { hovered, hoverProps } = useHover()
  const dark = provider === 'apple'
  const fg = dark ? colors.white : colors.ink
  const label = LABELS[provider]
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      {...hoverProps}
      style={{ borderRadius: radius.button }}
    >
      <View
        style={{
          minHeight: 52,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          paddingHorizontal: 16,
          borderRadius: radius.button,
          borderWidth: border.thin,
          borderColor: dark ? '#000' : colors.ink,
          backgroundColor: dark
            ? hovered
              ? '#2B2B2B'
              : '#000'
            : hovered
              ? colors.hover
              : colors.white,
          ...transition(['background-color'], motion.fast),
        }}
      >
        {provider === 'apple' ? (
          <AppleGlyph color={fg} />
        ) : provider === 'google' ? (
          <GoogleGlyph />
        ) : (
          <DiscordGlyph color="#5865F2" />
        )}
        <Text style={{ ...font('body', 600), fontSize: 17, color: fg }}>{label}</Text>
      </View>
    </Pressable>
  )
}
