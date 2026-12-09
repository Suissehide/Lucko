import { Countdown, colors, dark, font, Logo, PairingRow } from '@lucko/design-system'
import { TOURNAMENT_STATUS_LABELS } from '@lucko/shared'
import { Stack, useLocalSearchParams } from 'expo-router'
import { ScrollView, Text, useWindowDimensions, View } from 'react-native'
import {
  matchScore,
  matchStatus,
  PodRow,
  roundLabel,
  StandingsTable,
  useRoundSeconds,
} from '@/components/tournament/TournamentParts'
import { useTournamentTvQuery } from '@/queries/useTournament'

/**
 * Écran de salle (LKO-68), ouvert sur la TV du lieu par un lien secret, sans compte :
 * minuteur géant, appariements de la ronde et classement. Pseudos seulement ; rafraîchi toutes les 10 s.
 */
export default function TournamentTvScreen() {
  const { token } = useLocalSearchParams<{ token: string }>()
  const { data, isError } = useTournamentTvQuery(token)
  const seconds = useRoundSeconds(data?.currentRound)
  const wide = useWindowDimensions().width >= 1100
  const round = data?.currentRound

  const text = (size: number, color: string = colors.white, weight: 500 | 700 = 700) => ({
    ...font('body', weight),
    fontSize: size,
    color,
  })

  return (
    <View style={{ flex: 1, backgroundColor: dark.bg }}>
      <Stack.Screen options={{ title: data?.title ?? 'Écran TV', headerShown: false }} />
      <ScrollView contentContainerStyle={{ padding: 40, gap: 32 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
          }}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={text(20, dark.muted, 500)}>
              {data ? `${data.venue.name} · ${TOURNAMENT_STATUS_LABELS[data.status]}` : ' '}
            </Text>
            <Text style={{ ...font('display'), fontSize: 52, color: colors.white }}>
              {data?.title ?? (isError ? 'Lien expiré' : 'Chargement…')}
            </Text>
            {data?.prizes ? (
              <Text style={text(20, colors.rating, 500)}>{`Lots : ${data.prizes}`}</Text>
            ) : null}
          </View>
          <Logo size={56} />
        </View>

        {isError ? (
          <Text style={text(24, dark.muted, 500)}>
            Ce lien d’écran TV n’est plus valable : demande le nouveau lien à l’orga.
          </Text>
        ) : null}

        {data && round && data.status === 'RUNNING' ? (
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 40 }}>
            <View style={{ flex: wide ? 3 : undefined, gap: 20 }}>
              <Countdown
                variant="tv"
                tone="dark"
                seconds={seconds ?? 0}
                label={roundLabel(round, data.roundsTotal)}
              />
              <View style={{ gap: 4 }}>
                {round.pods.map((pod) => (
                  <PodRow key={pod.id} pod={pod} tone="dark" />
                ))}
                {round.matches.map((m, i) => (
                  <PairingRow
                    key={m.id}
                    variant="tv"
                    odd={i % 2 === 1}
                    table={m.table}
                    a={m.a.pseudo}
                    b={m.b?.pseudo}
                    score={m.validated || !m.b ? matchScore(m) : undefined}
                    status={matchStatus(m)}
                  />
                ))}
              </View>
            </View>
            <View style={{ flex: wide ? 2 : undefined, gap: 14 }}>
              <Text style={text(26)}>
                {round.phase === 'ELIMINATION' ? 'Classement du suisse' : 'Classement'}
              </Text>
              <StandingsTable standings={data.standings} tone="dark" compact limit={16} />
            </View>
          </View>
        ) : data && data.status === 'FINISHED' ? (
          <View style={{ gap: 14 }}>
            <Text style={text(30)}>Classement final</Text>
            <StandingsTable
              standings={data.standings}
              tone="dark"
              compact={data.structure === 'PODS'}
              limit={16}
            />
          </View>
        ) : data ? (
          <Text style={text(28, dark.muted, 500)}>
            Le tournoi n’a pas encore commencé : les appariements de la ronde 1 s’afficheront ici.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  )
}
