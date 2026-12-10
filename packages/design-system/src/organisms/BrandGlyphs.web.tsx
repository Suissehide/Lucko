import { APPLE_PATH, DISCORD_PATH, GOOGLE_PATHS, INSTAGRAM_PATH } from './brandGlyphPaths'

// react-native-svg ne compile pas dans le site Next : <svg> du DOM, rendu tel quel par react-native-web
export function InstagramGlyph({ color }: { color: string }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true">
      <path fill={color} d={INSTAGRAM_PATH} />
    </svg>
  )
}

export function DiscordGlyph({ color }: { color: string }) {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true">
      <path fill={color} d={DISCORD_PATH} />
    </svg>
  )
}

export function AppleGlyph({ color }: { color: string }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true">
      <path fill={color} d={APPLE_PATH} />
    </svg>
  )
}

export function GoogleGlyph() {
  return (
    <svg width={20} height={20} viewBox="0 0 48 48" aria-hidden="true">
      {GOOGLE_PATHS.map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  )
}
