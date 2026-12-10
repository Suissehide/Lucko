import {
  AvatarStack,
  Banner,
  Button,
  border,
  ChipGroup,
  ConfirmDialog,
  colors,
  IconButton,
  ListCard,
  ListRow,
  Note,
  PageTitle,
  SkeletonCard,
  StatusPill,
  Tag,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  EVENT_TYPE_LABELS,
  formatDistance,
  formatPrice,
  metersBetween,
  REPORT_REASON_LABELS,
  type ReportReason,
  shareLink,
} from '@lucko/shared'
import { createURL } from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { CalendarPlus, ChevronRight, Navigation } from 'lucide-react-native'
import { useState } from 'react'
import { Linking, View } from 'react-native'
import { DetailScreen } from '@/components/DetailScreen'
import { ExploreMap } from '@/components/explore/ExploreMap'
import { ShareButton } from '@/components/ShareButton'
import { PlayerTournament } from '@/components/tournament/PlayerTournament'
import { addToCalendar } from '@/lib/calendar'
import { eventPlaces, eventWhen, gameLabel, isFull } from '@/lib/explore'
import { openChat, openManageVenue, openVenue } from '@/lib/navigation'
import { useLocation } from '@/lib/useLocation'
import { openVenueTournament } from '@/lib/venueSpace'
import { useChatUnread } from '@/queries/useChat'
import { useEventMutations, useEventQuery } from '@/queries/useEvent'
import { useMeQuery } from '@/queries/useMe'

/** Motifs proposés pour un événement (les autres visent un joueur : triche, absence…). */
const EVENT_REPORT_REASONS: ReportReason[] = ['INAPPROPRIATE_CONTENT', 'MINOR_SAFETY', 'OTHER']

/** Fiche événement (B4, LKO-11) et inscription dans l'app, avec liste d'attente quand c'est complet. */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const me = useMeQuery()
  const { data: event, isError: failed, refetch } = useEventQuery(id)
  const { register, unregister, report } = useEventMutations(id)
  const staffRole = event && me?.venues.find((venue) => venue.id === event.venue.id)?.role
  // Chat du tournoi : inscrits et staff du lieu (organisateur)
  const member = event?.myRegistration === 'REGISTERED' || !!staffRole
  const [reportReason, setReportReason] = useState<ReportReason | null>(null)
  const unread = useChatUnread({ type: 'event', id }, member)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const { place, located } = useLocation()
  const pending = register.isPending || unregister.isPending
  const error = register.error ?? unregister.error
  const clearError = () => {
    register.reset()
    unregister.reset()
  }

  if (!event) {
    return (
      <DetailScreen title="Événement">
        {failed ? (
          <Banner
            tone="err"
            message="Impossible de charger cet événement."
            action="Réessayer"
            onAction={() => void refetch()}
          />
        ) : (
          <SkeletonCard />
        )}
      </DetailScreen>
    )
  }

  // Inscrit, ou soirée sans inscription dans l'app (entrée libre, site externe) : à venir et publiée
  const calendar =
    event.status === 'PUBLISHED' &&
    new Date(event.endsAt ?? event.startsAt) > new Date() &&
    (event.myRegistration === 'REGISTERED' || event.registrationMode !== 'IN_APP')
  const games = event.games.length ? event.games.map(gameLabel).join(', ') : 'Tous jeux'
  const { venue } = event
  const itinerary = () =>
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`,
    )
  const distance = located
    ? formatDistance(metersBetween({ latitude: place.lat, longitude: place.lng }, venue))
    : null
  const places = eventPlaces(event)
  const details = [
    { title: 'Récurrence', value: event.recurrenceLabel },
    { title: 'Prix', value: formatPrice(event.priceCents) },
    { title: 'Âge minimum', value: event.minAge ? `${event.minAge} ans` : null },
  ].filter((row): row is { title: string; value: string } => !!row.value)

  let footer = null
  if (event.status !== 'PUBLISHED') {
    footer = (
      <Button
        disabled
        label={event.status === 'DRAFT' ? 'Brouillon non publié' : 'Événement annulé'}
      />
    )
  } else if (event.registrationMode === 'EXTERNAL' && event.externalUrl) {
    const url = event.externalUrl
    footer = (
      <Button kind="event" label="S'inscrire sur le site" onPress={() => Linking.openURL(url)} />
    )
  } else if (event.registrationMode === 'IN_APP') {
    footer = !me ? (
      <Button
        kind="event"
        label="Se connecter pour s'inscrire"
        onPress={() => router.push('/auth')}
      />
    ) : event.myRegistration ? (
      <Button
        kind="ghost"
        label={
          event.myRegistration === 'WAITLISTED' ? "Quitter la liste d'attente" : 'Se désinscrire'
        }
        disabled={pending}
        onPress={() => setConfirmCancel(true)}
      />
    ) : event.ageRefusal ? (
      // Trop jeune (LKO-51) : le refus se lit avant de cliquer, pas après
      <Button disabled label={event.ageRefusal} />
    ) : (
      <Button
        kind="event"
        label={
          isFull(event)
            ? "Rejoindre la liste d'attente"
            : event.fillTonight
              ? "J'y vais"
              : "S'inscrire"
        }
        disabled={pending}
        onPress={() => register.mutate()}
      />
    )
  }

  return (
    <DetailScreen
      title={event.title}
      footer={footer}
      right={
        event.status === 'PUBLISHED' ? (
          <ShareButton
            path={shareLink.event(event.id, event.type === 'TOURNAMENT')}
            title={`${event.title} · ${venue.name}`}
          />
        ) : null
      }
    >
      <PageTitle eyebrow={`${EVENT_TYPE_LABELS[event.type]} · ${games}`} title={event.title} />
      {event.status !== 'PUBLISHED' || event.myRegistration || venue.isPartner ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {event.status === 'CANCELLED' ? <StatusPill tone="err" label="Annulé" /> : null}
          {event.status === 'DRAFT' ? <StatusPill tone="warn" label="Brouillon" /> : null}
          {event.status === 'HIDDEN' ? <StatusPill tone="err" label="Masqué par Lucko" /> : null}
          {event.myRegistration === 'REGISTERED' ? <StatusPill tone="ok" label="Inscrit" /> : null}
          {event.myRegistration === 'WAITLISTED' ? (
            <StatusPill tone="warn" label="En liste d'attente" />
          ) : null}
          {venue.isPartner ? <Tag variant="partner" label="Lieu partenaire" /> : null}
        </View>
      ) : null}
      {error ? <Banner tone="err" message={error.message} onClose={clearError} /> : null}
      {staffRole === 'MANAGER' || member ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {staffRole === 'MANAGER' ? (
            <Button
              small
              kind="ghost"
              label="Gérer les événements du lieu"
              onPress={() => openManageVenue(venue.id)}
            />
          ) : null}
          {member ? (
            <Button
              small
              kind="soft"
              label={`Chat de l'événement${unread ? ` · ${unread} non lu${unread > 1 ? 's' : ''}` : ''}`}
              onPress={() => openChat('event', id)}
            />
          ) : null}
        </View>
      ) : null}
      {event.registrationMode === 'NONE' && event.status === 'PUBLISHED' ? (
        <Note tone="plain">Entrée libre : pas besoin de s'inscrire, viens directement.</Note>
      ) : null}

      <ListCard>
        <ListRow
          inset={16}
          eyebrow="Quand"
          title={eventWhen(event.startsAt, event.endsAt, true)}
          right={
            calendar ? (
              <IconButton
                size={40}
                label="Ajouter au calendrier"
                icon={<CalendarPlus size={18} color={colors.ink} strokeWidth={2.5} />}
                onPress={() =>
                  void addToCalendar({
                    uid: `event-${id}`,
                    title: event.title,
                    startsAt: new Date(event.startsAt),
                    endsAt: event.endsAt ? new Date(event.endsAt) : null,
                    location: `${venue.name}, ${venue.address}`,
                    url: createURL(`/events/${id}`),
                  })
                }
              />
            ) : null
          }
          last={!details.length && !places}
        />
        {details.map((row, i) => (
          <ListRow
            key={row.title}
            inset={16}
            eyebrow={row.title}
            title={row.value}
            last={!places && i === details.length - 1}
          />
        ))}
        {places ? (
          <ListRow
            inset={16}
            eyebrow="Places"
            title={places}
            right={
              event.registeredCount ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AvatarStack names={event.attendees.map((a) => a.initial)} size={24} />
                  <Typography variant="small">
                    {event.registeredCount} inscrit{event.registeredCount > 1 ? 's' : ''}
                  </Typography>
                </View>
              ) : null
            }
            last
          />
        ) : null}
      </ListCard>

      {event.description ? (
        <View style={{ gap: 6 }}>
          <Typography variant="label">À propos</Typography>
          <Typography>{event.description}</Typography>
        </View>
      ) : null}

      <ListCard>
        <View style={{ height: 130, borderBottomWidth: border.base, borderColor: colors.ink }}>
          <ExploreMap
            center={{ lat: venue.latitude, lng: venue.longitude, label: venue.name }}
            venues={[venue]}
            selectedId={venue.id}
            onSelect={itinerary}
          />
        </View>
        <ListRow
          inset={16}
          title={venue.name}
          subtitle={[venue.address, distance].filter(Boolean).join(' · ')}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Typography variant="small">Voir le lieu</Typography>
              <ChevronRight size={16} color={colors.muted} strokeWidth={2.5} />
            </View>
          }
          onPress={() => openVenue(venue.slug)}
        />
        <ListRow
          inset={16}
          left={<Navigation size={18} color={colors.ink} strokeWidth={2.5} />}
          title="Itinéraire"
          last
          onPress={itinerary}
        />
      </ListCard>

      {event.type === 'TOURNAMENT' && event.status === 'PUBLISHED' ? (
        <>
          {staffRole ? (
            <View style={{ alignSelf: 'flex-start' }}>
              <Button
                small
                kind="event"
                label="Piloter le tournoi"
                onPress={() => openVenueTournament(event.venue.id, id)}
              />
            </View>
          ) : null}
          <PlayerTournament eventId={id} meId={me?.id} />
        </>
      ) : null}

      {me && !staffRole ? (
        report.isSuccess ? (
          <Note tone="plain">Merci : l'équipe Lucko va regarder cet événement.</Note>
        ) : (
          <View style={{ alignSelf: 'flex-start' }}>
            <TextLink label="Signaler cet événement" onPress={() => setReportReason('OTHER')} />
          </View>
        )
      ) : null}
      <ConfirmDialog
        visible={reportReason !== null}
        title="Signaler cet événement ?"
        message="L'équipe Lucko vérifie l'événement et peut le masquer."
        confirmLabel="Signaler"
        destructive
        confirmDisabled={report.isPending}
        onConfirm={() => {
          if (reportReason) report.mutate({ reason: reportReason })
          setReportReason(null)
        }}
        onCancel={() => setReportReason(null)}
      >
        <ChipGroup
          items={EVENT_REPORT_REASONS.map((key) => ({ key, label: REPORT_REASON_LABELS[key] }))}
          value={reportReason ?? 'OTHER'}
          onChange={setReportReason}
        />
      </ConfirmDialog>
      {report.error ? (
        <Banner tone="err" message={report.error.message} onClose={() => report.reset()} />
      ) : null}

      <ConfirmDialog
        visible={confirmCancel}
        title={
          event.myRegistration === 'WAITLISTED'
            ? "Quitter la liste d'attente ?"
            : 'Se désinscrire ?'
        }
        message={
          event.myRegistration === 'WAITLISTED'
            ? "Tu perdras ta position dans la liste d'attente."
            : "Ta place sera proposée au premier joueur de la liste d'attente."
        }
        confirmLabel="Confirmer"
        destructive
        onConfirm={() => {
          setConfirmCancel(false)
          unregister.mutate()
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </DetailScreen>
  )
}
