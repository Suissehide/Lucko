import {
  Banner,
  Button,
  ConfirmDialog,
  ContextMenu,
  type ContextMenuItem,
  colors,
  EmptyState,
  type MenuAnchor,
  PageTitle,
  Panel,
  ReviewCard,
  Segmented,
  SkeletonCard,
  StatusPill,
  Tag,
} from '@lucko/design-system'
import { EVENT_TYPE_LABELS, type VenueEvent } from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { CalendarX, Copy, Pencil, Plus, Repeat, Trophy, X } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { ManagerEventForm } from '@/components/venue/ManagerEventForm'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { eventWhen } from '@/lib/explore'
import { openEvent } from '@/lib/navigation'
import type { EditMode } from '@/lib/venueEvents'
import { openVenueTournament } from '@/lib/venueSpace'
import { useGamesQuery } from '@/queries/useGames'
import { useVenueEventMutations, useVenueEventsQuery } from '@/queries/useVenueEvents'

const WHEN = ['upcoming', 'past'] as const

const STATUS_PILLS = {
  DRAFT: <StatusPill tone="warn" label="Brouillon" />,
  CANCELLED: <StatusPill tone="err" label="Annulé" />,
  HIDDEN: <StatusPill tone="err" label="Masqué par Lucko" />,
  PUBLISHED: null,
}

/**
 * Événements du lieu (LKO-61), publiés gratuitement qu'il soit partenaire ou non. Tap sur une carte : la
 * fiche ; « … » (LKO-195) : piloter, modifier une date ou la série, dupliquer, annuler avec confirmation.
 */
export default function ManageVenueEventsScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const [when, setWhen] = useState(0)
  const events = useVenueEventsQuery(venueId, WHEN[when] ?? 'upcoming')
  const games = useGamesQuery().data ?? []
  const { cancel } = useVenueEventMutations(venueId)
  const [editing, setEditing] = useState<EditMode | null>(null)
  const [menu, setMenu] = useState<{ event: VenueEvent; anchor: MenuAnchor } | null>(null)
  const [cancelling, setCancelling] = useState<{ event: VenueEvent; series: boolean } | null>(null)
  const gameName = (id: string) => games.find((g) => g.id === id)?.name
  const edit = (mode: EditMode) => {
    setEditing(mode)
    cancel.reset()
  }

  const menuItems = (event: VenueEvent): ContextMenuItem[] => {
    const live = (event.status === 'PUBLISHED' || event.status === 'DRAFT') && when === 0
    const items: (ContextMenuItem | false)[] = [
      event.type === 'TOURNAMENT' &&
        event.status === 'PUBLISHED' && {
          label: 'Piloter le tournoi',
          icon: Trophy,
          onPress: () => openVenueTournament(venueId, event.id),
        },
      live && {
        label: event.series ? 'Modifier la date' : 'Modifier',
        icon: Pencil,
        onPress: () => edit({ kind: 'edit', event, scope: 'occurrence' }),
      },
      live &&
        !!event.series && {
          label: 'Modifier la série',
          icon: Repeat,
          onPress: () => edit({ kind: 'edit', event, scope: 'series' }),
        },
      { label: 'Dupliquer', icon: Copy, onPress: () => edit({ kind: 'duplicate', event }) },
      live && {
        label: event.series ? 'Annuler cette date' : 'Annuler l’événement',
        icon: X,
        danger: true,
        onPress: () => setCancelling({ event, series: false }),
      },
      live &&
        !!event.series && {
          label: 'Arrêter la série',
          icon: X,
          danger: true,
          onPress: () => setCancelling({ event, series: true }),
        },
    ]
    return items.filter((item): item is ContextMenuItem => !!item)
  }

  return (
    <VenueScreen venueId={venueId} section="events">
      <PageTitle title="Événements" />

      {editing ? (
        <Panel
          title={
            editing.kind === 'create'
              ? 'Nouvel événement'
              : editing.kind === 'duplicate'
                ? 'Dupliquer l’événement'
                : editing.scope === 'series'
                  ? 'Modifier la série'
                  : 'Modifier la date'
          }
        >
          <ManagerEventForm
            key={editing.kind === 'create' ? 'new' : `${editing.kind}-${editing.event.id}`}
            venueId={venueId}
            mode={editing}
            games={games}
            onDone={() => setEditing(null)}
          />
        </Panel>
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button
            kind="event"
            icon={Plus}
            label="Nouvel événement"
            onPress={() => edit({ kind: 'create' })}
          />
        </View>
      )}

      <Segmented
        items={['À venir', 'Passés']}
        value={when}
        onChange={setWhen}
        color={colors.event}
      />
      {cancel.error ? (
        <Banner tone="err" message={cancel.error.message} onClose={() => cancel.reset()} />
      ) : null}

      {events.isError ? (
        <Banner
          tone="err"
          message={events.error.message}
          action="Réessayer"
          onAction={() => void events.refetch()}
        />
      ) : !events.data ? (
        <SkeletonCard />
      ) : events.data.length === 0 ? (
        <EmptyState
          dashed
          icon={<CalendarX size={28} color={colors.ink} strokeWidth={2.5} />}
          title={when === 0 ? 'Agenda vide' : 'Rien de passé'}
          text={
            when === 0
              ? 'Publie ta première soirée : elle apparaîtra sur la fiche du lieu et dans l’agenda des joueurs.'
              : 'Les événements passés du lieu apparaîtront ici.'
          }
        />
      ) : (
        <View style={{ gap: 12 }}>
          {events.data.map((event) => {
            const inscrits =
              event.registrationMode === 'IN_APP'
                ? `${event.registered} inscrit${event.registered > 1 ? 's' : ''}${event.capacity ? ` / ${event.capacity}` : ''}${event.waitlisted ? ` · ${event.waitlisted} en attente` : ''}`
                : event.registrationMode === 'EXTERNAL'
                  ? 'Billetterie externe'
                  : 'Entrée libre'
            return (
              <ReviewCard
                key={event.id}
                title={event.title}
                tags={
                  <>
                    <Tag label={EVENT_TYPE_LABELS[event.type]} variant="event" />
                    {event.series ? <StatusPill tone="info" label={event.series.label} /> : null}
                    {event.overridden ? (
                      <StatusPill tone="neutral" label="Modifiée à part" />
                    ) : null}
                    {STATUS_PILLS[event.status]}
                  </>
                }
                meta={eventWhen(event.startsAt, event.endsAt)}
                body={[
                  inscrits,
                  event.gameIds.map(gameName).filter(Boolean).join(', ') || 'Tous jeux',
                ].join(' · ')}
                onPress={() => openEvent(event.id)}
                onMenu={(anchor) => setMenu({ event, anchor })}
              />
            )
          })}
        </View>
      )}

      <ContextMenu
        anchor={menu?.anchor ?? null}
        align="right"
        items={(menu ? menuItems(menu.event) : []).map((item) => ({
          ...item,
          onPress: () => {
            setMenu(null)
            item.onPress()
          },
        }))}
        onClose={() => setMenu(null)}
      />

      <ConfirmDialog
        visible={cancelling !== null}
        title={cancelling?.series ? 'Arrêter la série ?' : 'Annuler cette date ?'}
        message={
          cancelling?.series
            ? 'Cette date et toutes les suivantes sont annulées. Les inscrits sont prévenus par notification et e-mail.'
            : 'Les inscrits et la liste d’attente sont prévenus par notification et e-mail.'
        }
        confirmLabel={cancelling?.series ? 'Arrêter la série' : 'Annuler la date'}
        cancelLabel={cancelling?.series ? 'Garder la série' : 'Garder la date'}
        destructive
        onCancel={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) cancel.mutate({ id: cancelling.event.id, series: cancelling.series })
          setCancelling(null)
        }}
      />
    </VenueScreen>
  )
}
