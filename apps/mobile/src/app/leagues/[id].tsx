import {
  Banner,
  colors,
  EmptyState,
  ListCard,
  ListRow,
  Note,
  PageTitle,
  Section,
  SkeletonCard,
  StatusPill,
  Typography,
} from '@lucko/design-system'
import { TOURNAMENT_STATUS_LABELS } from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { Trophy } from 'lucide-react-native'
import { View } from 'react-native'
import { DetailScreen } from '@/components/DetailScreen'
import { LeagueStandings, leagueScoringText } from '@/components/tournament/LeagueStandings'
import { eventWhen, shortDay } from '@/lib/explore'
import { openEvent, openVenue } from '@/lib/navigation'
import { useLeagueQuery } from '@/queries/useLeagues'
import { useMeQuery } from '@/queries/useMe'

/** Ligue maison d'un lieu (LKO-70), vue des joueurs : barème, soirées, classement avec ma place. */
export default function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const me = useMeQuery()
  const { data, isError, refetch } = useLeagueQuery(id)

  return (
    <DetailScreen title={data?.name ?? 'Ligue'}>
      {isError ? (
        <Banner
          tone="err"
          message="Impossible de charger cette ligue."
          action="Réessayer"
          onAction={() => void refetch()}
        />
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <PageTitle
            eyebrow={`Ligue · ${data.venue.name}${data.game ? ` · ${data.game.name}` : ''}`}
            title={data.name}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <StatusPill
              tone={data.finished ? 'strong' : 'ok'}
              label={data.finished ? 'Terminée' : 'En cours'}
            />
            <StatusPill
              tone="neutral"
              label={`Du ${shortDay(`${data.startsOn}T12:00:00Z`)} au ${shortDay(`${data.endsOn}T12:00:00Z`)}`}
            />
          </View>
          <Typography variant="small">{leagueScoringText(data)}</Typography>
          {data.prizes ? <Note icon={Trophy}>{`Lots : ${data.prizes}`}</Note> : null}

          <Section title={data.finished ? 'Classement final' : 'Classement'}>
            {data.standings.length ? (
              <LeagueStandings standings={data.standings} highlight={me?.id} />
            ) : (
              <EmptyState
                dashed
                icon={<Trophy size={28} color={colors.ink} strokeWidth={2.5} />}
                title="Pas encore de points"
                text="Le classement se remplit à la clôture de chaque tournoi de la ligue."
              />
            )}
          </Section>

          <Section title={`Soirées · ${data.tournaments.length}`}>
            {data.tournaments.length ? (
              <ListCard>
                {data.tournaments.map((t, i) => (
                  <ListRow
                    key={t.eventId}
                    inset={16}
                    title={t.title}
                    subtitle={`${eventWhen(t.startsAt, null)} · ${TOURNAMENT_STATUS_LABELS[t.status]}`}
                    onPress={() => openEvent(t.eventId)}
                    last={i === data.tournaments.length - 1}
                  />
                ))}
              </ListCard>
            ) : (
              <Typography variant="small">Aucun tournoi rattaché pour l’instant.</Typography>
            )}
          </Section>

          <View style={{ alignSelf: 'flex-start' }}>
            <ListRow
              title={data.venue.name}
              subtitle="Voir le lieu"
              onPress={() => openVenue(data.venue.slug)}
              last
            />
          </View>
        </>
      )}
    </DetailScreen>
  )
}
