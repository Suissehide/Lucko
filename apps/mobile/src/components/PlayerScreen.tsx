import { MobileScreen, type PlayerTab, PlayerTabBar, WebScreen } from '@lucko/design-system'
import type { ReactNode } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openCreateRoom, openTab } from '@/lib/navigation'
import { useTabBadges } from '@/queries/useChat'
import { PlayerNav } from './PlayerNav'

/** Écran d'un onglet joueur : barre du site sur desktop, barre d'onglets sur téléphone. */
export function PlayerScreen({
  tab,
  wide,
  header,
  pushed,
  scroll,
  footer,
  fullBleed,
  children,
}: {
  /** `agenda` n'est un onglet que sur desktop ; sur téléphone, c'est Explorer. */
  tab: PlayerTab | 'agenda'
  wide: boolean
  /** Téléphone : en-tête fixe au-dessus du contenu. */
  header?: ReactNode
  /** Écran poussé (édition) : pas de barre d'onglets sur téléphone. */
  pushed?: boolean
  /** Téléphone : `false` pour un contenu qui prend toute la hauteur (carte plein écran). */
  scroll?: boolean
  /** Actions : pied fixe sur téléphone, à la suite du contenu sur desktop. */
  footer?: ReactNode
  /** Desktop : contenu bord à bord sur toute la hauteur (carte plein écran). */
  fullBleed?: boolean
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const badges = useTabBadges()
  if (!wide) {
    return (
      <MobileScreen
        insets={insets}
        header={header}
        scroll={scroll}
        footer={footer}
        tabBar={
          pushed ? undefined : (
            <PlayerTabBar
              active={tab === 'agenda' ? 'explorer' : tab}
              badges={badges}
              onSelect={openTab}
              onCreate={() => openCreateRoom()}
              bottomInset={Math.max(22, insets.bottom)}
            />
          )
        }
      >
        {children}
      </MobileScreen>
    )
  }
  return (
    <WebScreen nav={<PlayerNav active={tab} />} fullBleed={fullBleed} contentStyle={{ gap: 40 }}>
      {children}
      {footer}
    </WebScreen>
  )
}
