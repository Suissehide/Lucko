import {
  Banner,
  MobileScreen,
  ScreenHeader,
  Sidebar,
  TextLink,
  WebScreen,
  WebSidebarLayout,
} from '@lucko/design-system'
import { ArrowLeft, MessageSquare } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PlayerNav } from '@/components/PlayerNav'
import { goBack, openFeedback, openTab } from '@/lib/navigation'
import {
  openVenueSection,
  VENUE_SECTIONS,
  type VenueSection,
  venueSections,
  venueSidebarItems,
} from '@/lib/venueSpace'
import { useMeQuery } from '@/queries/useMe'

const WIDE = 900

/**
 * Écran du mode lieu (LKO-181). Desktop : barre latérale verte avec les sections du lieu, selon le rôle,
 * et « Retour au mode joueur ». Téléphone : en-tête avec retour vers « Ce soir », qui liste les sections.
 * Une section qui n'est pas ouverte à ce membre (staff sur la fiche) affiche un refus.
 */
export function VenueScreen({
  venueId,
  section,
  title,
  footer,
  children,
}: {
  venueId: string
  section: VenueSection
  /** Titre de l'en-tête du téléphone ; par défaut le nom de la section. */
  title?: string
  footer?: ReactNode
  children: ReactNode
}) {
  const wide = useWindowDimensions().width >= WIDE
  const insets = useSafeAreaInsets()
  const me = useMeQuery({ required: true })
  const venue = me?.venues.find((v) => v.id === venueId)
  const allowed = venue ? venueSections(venue).includes(section) : false
  const content =
    me && !allowed ? (
      <Banner
        tone="err"
        message={
          venue
            ? 'Cette partie de l’espace lieu est réservée au gérant.'
            : 'Tu ne fais pas partie de l’équipe de ce lieu.'
        }
      />
    ) : (
      children
    )

  if (!wide) {
    const home = section === 'tonight'
    return (
      <MobileScreen
        insets={insets}
        venueMode={venue?.name}
        header={(scrolled) => (
          <ScreenHeader
            title={title ?? VENUE_SECTIONS[section].label}
            titleHidden={!scrolled}
            onBack={home ? goBack : () => openVenueSection(venueId, 'tonight')}
          />
        )}
        footer={allowed ? footer : null}
      >
        {content}
      </MobileScreen>
    )
  }

  if (!venue) {
    return (
      <WebScreen nav={<PlayerNav active="" create={false} />}>
        <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', gap: 28 }}>
          {content}
        </View>
      </WebScreen>
    )
  }

  return (
    <WebSidebarLayout
      sidebar={
        <Sidebar
          title={venue.name}
          items={venueSidebarItems(venue)}
          active={section}
          onSelect={(key) => openVenueSection(venueId, key as VenueSection)}
          footer={
            <View style={{ gap: 12 }}>
              <TextLink
                icon={MessageSquare}
                label="Un souci, une idée ?"
                onPress={() => openFeedback('Espace lieu')}
              />
              <TextLink icon={ArrowLeft} label="Mode joueur" onPress={() => openTab('profil')} />
            </View>
          }
        />
      }
    >
      <View style={{ width: '100%', maxWidth: 960, gap: 28, paddingBottom: 16 }}>
        {content}
        {footer && allowed ? (
          <View style={{ alignSelf: 'flex-start', gap: 12 }}>{footer}</View>
        ) : null}
      </View>
    </WebSidebarLayout>
  )
}
