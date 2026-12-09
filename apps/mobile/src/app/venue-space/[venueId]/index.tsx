import {
  Banner,
  Button,
  colors,
  EmptyState,
  ListCard,
  ListRow,
  PageTitle,
  Section,
  SkeletonCard,
  StatCard,
  StatusPill,
} from '@lucko/design-system'
import { EVENT_TYPE_LABELS, formatHour, type VenueTonight } from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import {
  CalendarPlus,
  ChevronRight,
  Dices,
  Megaphone,
  MessageSquare,
  QrCode,
  UserCheck,
} from 'lucide-react-native'
import { useWindowDimensions, View } from 'react-native'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { shortDay } from '@/lib/explore'
import { openEvent, openFeedback, openRoom } from '@/lib/navigation'
import {
  openVenueSection,
  openVenueTournament,
  VENUE_SECTIONS,
  venueSections,
} from '@/lib/venueSpace'
import { useMeQuery } from '@/queries/useMe'
import { useVenueTonightQuery } from '@/queries/useVenueManage'

const WIDE = 900

const MENU_GROUPS = ['Programmation', 'Mon lieu', 'Gestion'] as const

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** « 12 inscrits / 16 · 2 en attente · 5 pointés » */
function eventLine(event: VenueTonight['events'][number]) {
  if (event.registrationMode === 'NONE') return 'Entrée libre'
  if (event.registrationMode === 'EXTERNAL') return 'Billetterie externe'
  const parts = [
    `${plural(event.registered, 'inscrit')}${event.capacity ? ` / ${event.capacity}` : ''}`,
  ]
  if (event.waitlisted) parts.push(`${event.waitlisted} en attente`)
  if (event.checkedIn) parts.push(plural(event.checkedIn, 'pointé'))
  return parts.join(' · ')
}

/**
 * Accueil de l'espace lieu (LKO-180, 181, 194) : la soirée en cours d'un coup d'œil, pour le gérant comme pour
 * le staff. Sur téléphone, il liste aussi les autres parties de l'espace lieu (la barre latérale du web).
 */
export default function VenueTonightScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const wide = useWindowDimensions().width >= WIDE
  const venue = useMeQuery({ required: true })?.venues.find((v) => v.id === venueId)
  const tonight = useVenueTonightQuery(venueId)
  const manager = venue?.role === 'MANAGER'
  const data = tonight.data

  // Ce soir et ses trois actions sont déjà en haut de l'écran : pas de doublon dans le menu (LKO-194)
  const sections = venue ? venueSections(venue) : []

  return (
    <VenueScreen venueId={venueId} section="tonight">
      <PageTitle
        eyebrow={venue ? `Espace lieu · ${venue.name}` : 'Espace lieu'}
        title="Ce soir"
        note={data ? shortDay(`${data.date}T12:00:00Z`) : undefined}
      />

      {tonight.isError ? (
        <Banner
          tone="err"
          message={tonight.error.message}
          action="Réessayer"
          onAction={() => void tonight.refetch()}
        />
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          {data.open === null ? (
            manager ? (
              <Banner
                tone="warn"
                message="Tes horaires ne sont pas renseignés : les joueurs ne savent pas quand venir."
                action="Saisir les horaires"
                onAction={() => openVenueSection(venueId, 'hours')}
              />
            ) : null
          ) : (
            <StatusPill
              tone={data.open ? 'ok' : 'err'}
              label={data.open ? 'Ouvert ce soir' : 'Fermé ce soir'}
            />
          )}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {[
              { value: data.expectedPlayers, label: 'Joueurs attendus' },
              { value: data.events.length, label: 'Événements' },
              { value: data.rooms.length, label: 'Rooms' },
              ...(data.visits === null ? [] : [{ value: data.visits, label: 'Passages Lucko' }]),
            ].map((stat) => (
              <View key={stat.label} style={{ flexBasis: wide ? 180 : 140, flexGrow: 1 }}>
                <StatCard
                  layout="label-first"
                  bg={colors.white}
                  value={String(stat.value)}
                  label={stat.label}
                  empty={stat.value === 0}
                />
              </View>
            ))}
          </View>

          <View style={{ gap: 10, maxWidth: wide ? 520 : undefined }}>
            <Button
              kind="venue"
              icon={UserCheck}
              label="Pointer les présents"
              onPress={() => openVenueSection(venueId, 'presence')}
            />
            {venue?.isPartner ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    small
                    kind="ghost"
                    icon={QrCode}
                    label="Scanner un QR"
                    onPress={() => openVenueSection(venueId, 'scan')}
                  />
                </View>
                {manager ? (
                  <View style={{ flex: 1 }}>
                    <Button
                      small
                      kind="ghost"
                      icon={Megaphone}
                      label="Remplir ce soir"
                      onPress={() => openVenueSection(venueId, 'fill')}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <Section title="Événements">
            {data.events.length ? (
              <ListCard>
                {data.events.map((event, i) => (
                  <ListRow
                    key={event.id}
                    inset={16}
                    title={`${formatHour(event.startsAt)} · ${event.title}`}
                    subtitle={`${EVENT_TYPE_LABELS[event.type]} · ${eventLine(event)}`}
                    onPress={() =>
                      event.type === 'TOURNAMENT'
                        ? openVenueTournament(venueId, event.id)
                        : openEvent(event.id)
                    }
                    last={i === data.events.length - 1}
                  />
                ))}
              </ListCard>
            ) : (
              <EmptyState
                dashed
                icon={<CalendarPlus size={28} color={colors.ink} strokeWidth={2.5} />}
                title="Pas d’événement ce soir"
                text={
                  manager
                    ? 'Un tournoi, une soirée découverte ? Publie-le : il apparaît dans l’agenda des joueurs.'
                    : 'Les événements publiés par le lieu apparaîtront ici.'
                }
                action={
                  manager ? (
                    <Button
                      small
                      kind="event"
                      label="Publier un événement"
                      onPress={() => openVenueSection(venueId, 'events')}
                    />
                  ) : undefined
                }
              />
            )}
          </Section>

          <Section title="Rooms des joueurs">
            {data.rooms.length ? (
              <ListCard>
                {data.rooms.map((room, i) => (
                  <ListRow
                    key={room.id}
                    inset={16}
                    title={`${formatHour(room.startsAt)} · ${room.game}`}
                    subtitle={`${room.mode === 'RANKED' ? 'Classée' : 'Normale'} · ${room.players} / ${room.capacity} joueurs`}
                    onPress={() => openRoom(room.id)}
                    last={i === data.rooms.length - 1}
                  />
                ))}
              </ListCard>
            ) : (
              <EmptyState
                dashed
                icon={<Dices size={28} color={colors.ink} strokeWidth={2.5} />}
                title="Pas de room ce soir"
                text="Aucune room n’est prévue chez toi ce soir. Les joueurs les créent depuis la fiche du lieu."
              />
            )}
          </Section>
        </>
      )}

      {/* Téléphone : pas de barre latérale, les autres parties de l'espace lieu sont listées ici */}
      {!wide
        ? MENU_GROUPS.map((group) => {
            const keys = sections.filter((key) => VENUE_SECTIONS[key].group === group)
            return keys.length ? (
              <Section key={group} title={group}>
                <ListCard>
                  {keys.map((key, i) => {
                    const { label, hint, icon: Icon } = VENUE_SECTIONS[key]
                    return (
                      <ListRow
                        key={key}
                        inset={16}
                        left={<Icon size={20} color={colors.ink} strokeWidth={2.5} />}
                        title={label}
                        subtitle={hint}
                        right={<ChevronRight size={16} color={colors.muted} strokeWidth={2.5} />}
                        onPress={() => openVenueSection(venueId, key)}
                        last={i === keys.length - 1}
                      />
                    )
                  })}
                </ListCard>
              </Section>
            ) : null
          })
        : null}
      {!wide ? (
        <ListCard>
          <ListRow
            inset={16}
            left={<MessageSquare size={20} color={colors.ink} strokeWidth={2.5} />}
            title="Un souci, une idée ?"
            subtitle="Envoyer un retour à l’équipe Lucko"
            onPress={() => openFeedback('Espace lieu')}
            last
          />
        </ListCard>
      ) : null}
    </VenueScreen>
  )
}
