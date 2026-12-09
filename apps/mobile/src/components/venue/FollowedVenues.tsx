import { Button, ListCard, ListRow, Section, Toggle, Typography } from '@lucko/design-system'
import { View } from 'react-native'
import { openVenue } from '@/lib/navigation'
import { useFollowedVenuesQuery, useFollowNotify } from '@/queries/useVenueFollow'

/**
 * « Lieux suivis » du profil (LKO-63) : chaque lieu, ses événements à venir et ses notifications,
 * à couper lieu par lieu (le sujet « Lieux suivis » des réglages les coupe toutes).
 */
export function FollowedVenues() {
  const { data } = useFollowedVenuesQuery()
  const notify = useFollowNotify()
  if (!data) return null
  return (
    <Section title="Lieux suivis">
      {data.length ? (
        <ListCard>
          {data.map((v, i) => (
            <ListRow
              key={v.id}
              inset={16}
              title={v.name}
              subtitle={[
                v.quarter ?? v.city,
                v.upcomingEventCount
                  ? `${v.upcomingEventCount} événement${v.upcomingEventCount > 1 ? 's' : ''} à venir`
                  : 'Pas d’événement prévu',
              ].join(' · ')}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Toggle
                    label="Notifications"
                    value={v.notifyPush}
                    onChange={(notifyPush) => notify.mutate({ venueId: v.id, notifyPush })}
                  />
                  <Button small kind="ghost" label="Voir" onPress={() => openVenue(v.slug)} />
                </View>
              }
              last={i === data.length - 1}
            />
          ))}
        </ListCard>
      ) : (
        <Typography variant="small">
          Suis un lieu depuis sa fiche : tu sauras dès qu’il publie une soirée ou qu’il cherche des
          joueurs pour ce soir.
        </Typography>
      )}
    </Section>
  )
}
