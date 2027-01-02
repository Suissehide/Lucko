import { Button, playerNavItems, TopNav } from '@lucko/design-system'
import { router } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { Platform, useWindowDimensions } from 'react-native'
import {
  openCreateRoom,
  openHome,
  openSettings,
  openSite,
  openTab,
  tabHref,
} from '@/lib/navigation'
import { visibleAvatar } from '@/lib/profile'
import { openVenueSpace } from '@/lib/venueSpace'
import { useTabBadges } from '@/queries/useChat'
import { signOut, useMeQuery, useSignedOut } from '@/queries/useMe'

/** En dessous, « Créer une room » et « Se connecter » ne tiennent pas ensemble dans la barre. */
const ROOMY = 1000

/** Barre du site des écrans joueur (desktop) : onglets, création de room, puis menu du compte ou « Se connecter ». */
export function PlayerNav({ active, create = true }: { active: string; create?: boolean }) {
  const me = useMeQuery()
  const signedOut = useSignedOut()
  const roomy = useWindowDimensions().width >= ROOMY
  const badges = useTabBadges()
  return (
    <TopNav
      items={playerNavItems.map((item) => ({
        ...item,
        badge: badges[item.key as 'messages'],
        href: Platform.OS === 'web' ? tabHref(item.key) : undefined,
      }))}
      active={active}
      onSelect={openTab}
      onHome={openHome}
      right={
        <>
          {create && (roomy || !signedOut) ? (
            <Button
              small
              kind="rating"
              icon={Plus}
              label="Créer une room"
              onPress={() => openCreateRoom()}
            />
          ) : null}
          {signedOut ? (
            // `push` : la connexion ramène sur cette page (LKO-209)
            <Button small kind="ghost" label="Se connecter" onPress={() => router.push('/auth')} />
          ) : null}
        </>
      }
      account={
        me
          ? {
              pseudo: me.pseudo ?? '',
              email: me.email,
              avatarUri: visibleAvatar(me),
              items: [
                { label: 'Mon profil', onPress: () => openTab('profil') },
                { label: 'Réglages du compte', onPress: openSettings },
                { label: 'Aide', onPress: () => openSite('/help') },
                // Gérant ou staff : son espace lieu en un clic, comme le back-office pour l'admin
                ...me.venues.map((venue) => ({
                  label: me.venues.length > 1 ? `Espace lieu · ${venue.name}` : 'Espace lieu',
                  onPress: () => openVenueSpace(venue.id),
                })),
                ...(me.role === 'ADMIN'
                  ? [{ label: 'Back-office', onPress: () => router.push('/admin') }]
                  : []),
              ],
              onSignOut: () => void signOut(),
            }
          : undefined
      }
    />
  )
}
