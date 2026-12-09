import { border, colors, font, radius } from '@lucko/design-system'
import type { League } from '@lucko/shared'
import { Text, View } from 'react-native'

/** Classement d'une ligue : rang, joueur, points retenus, soirées jouées, victoires. */
export function LeagueStandings({
  standings,
  highlight,
}: {
  standings: League['standings']
  highlight?: string
}) {
  const head = (label: string, width?: number) => (
    <Text
      key={label}
      style={{
        ...font('mono', 700),
        fontSize: 11,
        textTransform: 'uppercase',
        color: colors.muted,
        textAlign: width ? 'right' : 'left',
        ...(width ? { width } : { flex: 1 }),
      }}
    >
      {label}
    </Text>
  )
  return (
    <View
      role="table"
      style={{
        borderWidth: border.base,
        borderColor: colors.ink,
        borderRadius: radius.card,
        backgroundColor: colors.white,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: 14,
          paddingVertical: 8,
          backgroundColor: colors.creamDark,
        }}
      >
        {head('#', 30)}
        {head('Joueur')}
        {head('Pts', 44)}
        {head('Soirées', 64)}
        {head('V', 30)}
      </View>
      {standings.map((s, i) => (
        <View
          key={s.id}
          role="row"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderTopWidth: i ? 1 : 0,
            borderTopColor: colors.line,
            backgroundColor: s.id === highlight ? colors.ratingSoft : 'transparent',
          }}
        >
          <Text style={{ ...font('mono', 700), fontSize: 14, width: 30, color: colors.ink }}>
            {s.rank}
          </Text>
          <Text
            numberOfLines={1}
            style={{ ...font('body', 700), fontSize: 14, flex: 1, color: colors.ink }}
          >
            {s.pseudo}
          </Text>
          <Text
            style={{
              ...font('mono', 700),
              fontSize: 14,
              width: 44,
              textAlign: 'right',
              color: colors.ink,
            }}
          >
            {s.points}
          </Text>
          <Text
            style={{
              ...font('body', 400),
              fontSize: 14,
              width: 64,
              textAlign: 'right',
              color: colors.muted,
            }}
          >
            {s.events}
          </Text>
          <Text
            style={{
              ...font('body', 400),
              fontSize: 14,
              width: 30,
              textAlign: 'right',
              color: colors.muted,
            }}
          >
            {s.wins}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Barème en une phrase : « 1 pt par soirée, 1 par victoire, 8 / 5 / 3 / 2 pour le top 4 ». */
export const leagueScoringText = (l: {
  participationPoints: number
  winPoints: number
  placePoints: number[]
  bestOf: number | null
}) =>
  [
    `${l.participationPoints} pt${l.participationPoints > 1 ? 's' : ''} par soirée jouée`,
    `${l.winPoints} par victoire`,
    l.placePoints.length
      ? `${l.placePoints.join(' / ')} pour le top ${l.placePoints.length}`
      : null,
    l.bestOf ? `${l.bestOf} meilleures soirées retenues` : null,
  ]
    .filter(Boolean)
    .join(' · ')
