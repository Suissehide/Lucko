import { border, colors, dark, font, radius } from '@lucko/design-system'
import {
  resultScore,
  roundRemainingSeconds,
  type TournamentMatch,
  type TournamentRound,
  type TournamentStanding,
} from '@lucko/shared'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'

// Morceaux communs aux écrans de tournoi (LKO-65 à 69) : minuteur, statut d'une table, classement.

/** Secondes restantes de la ronde, recalculées chaque seconde ; null avant le début. */
export function useRoundSeconds(round: TournamentRound | null | undefined) {
  const [now, setNow] = useState(() => new Date())
  const running = !!round && !round.finished && round.pausedRemainingSec === null
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [running])
  return round ? roundRemainingSeconds(round, now) : null
}

export const roundLabel = (round: TournamentRound, total: number) =>
  `Ronde ${round.number} / ${total}${round.finished ? ' · terminée' : round.pausedRemainingSec !== null ? ' · en pause' : ''}`

/** Statut d'une table pour `PairingRow` : bye, validée ou en cours. */
export const matchStatus = (m: TournamentMatch) =>
  !m.b ? ('bye' as const) : m.validated ? ('done' as const) : ('live' as const)

export const matchScore = (m: TournamentMatch) => (m.b ? (resultScore(m) ?? undefined) : '2-0')

const pct = (v: number) => `${Math.round(v * 100)} %`

/**
 * Classement : rang, pseudo, points, bilan V-D-N et départages (OMW, GW, OGW).
 * `tone="dark"` pour l'écran TV ; `compact` masque les départages (téléphone).
 */
export function StandingsTable({
  standings,
  tone = 'light',
  compact,
  limit,
  highlight,
}: {
  standings: TournamentStanding[]
  tone?: 'light' | 'dark'
  compact?: boolean
  limit?: number
  /** Joueur mis en avant (moi, dans la vue joueur). */
  highlight?: string
}) {
  const tv = tone === 'dark'
  const fg = tv ? colors.white : colors.ink
  const sub = tv ? dark.muted : colors.muted
  const size = tv ? 22 : 14
  const rows = limit ? standings.slice(0, limit) : standings
  const cell = (text: string, width: number, strong?: boolean, color: string = fg) => (
    <Text
      style={{
        ...(strong ? font('mono', 700) : font('body', 400)),
        fontSize: size,
        width,
        textAlign: 'right',
        color,
      }}
    >
      {text}
    </Text>
  )
  const w = tv ? 1.6 : 1
  return (
    <View
      role="table"
      style={{
        borderWidth: tv ? 0 : border.base,
        borderColor: colors.ink,
        borderRadius: radius.card,
        backgroundColor: tv ? 'transparent' : colors.white,
        overflow: 'hidden',
      }}
    >
      <View
        role="row"
        style={{
          flexDirection: 'row',
          paddingHorizontal: 14,
          paddingVertical: 8,
          gap: 8,
          backgroundColor: tv ? dark.card : colors.creamDark,
        }}
      >
        {[
          ['#', 34 * w, 'left'],
          ['Joueur', 0, 'left'],
          ['Pts', 44 * w, 'right'],
          ['V-D-N', 64 * w, 'right'],
          ...(compact
            ? []
            : [
                ['OMW', 58 * w, 'right'],
                ['GW', 58 * w, 'right'],
                ['OGW', 58 * w, 'right'],
              ]),
        ].map(([label, width, align]) => (
          <Text
            key={label as string}
            style={{
              ...font('mono', 700),
              fontSize: tv ? 15 : 11,
              textTransform: 'uppercase',
              color: sub,
              textAlign: align as 'left' | 'right',
              ...(width ? { width: width as number } : { flex: 1 }),
            }}
          >
            {label}
          </Text>
        ))}
      </View>
      {rows.map((s, i) => {
        const me = s.id === highlight
        return (
          <View
            key={s.id}
            role="row"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingVertical: tv ? 10 : 9,
              gap: 8,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: tv ? dark.line : colors.line,
              backgroundColor: me ? colors.ratingSoft : tv && i % 2 ? dark.cardAlt : 'transparent',
            }}
          >
            <Text style={{ ...font('mono', 700), fontSize: size, width: 34 * w, color: fg }}>
              {s.rank}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                ...font('body', 700),
                fontSize: size,
                flex: 1,
                color: s.dropped ? sub : me ? colors.ink : fg,
                textDecorationLine: s.dropped ? 'line-through' : 'none',
              }}
            >
              {s.pseudo}
              {s.dropped ? ' (drop)' : ''}
            </Text>
            {cell(String(s.points), 44 * w, true, me ? colors.ink : fg)}
            {cell(`${s.wins}-${s.losses}-${s.draws}`, 64 * w, false, me ? colors.ink : fg)}
            {compact
              ? null
              : [s.omwp, s.gwp, s.ogwp].map((v, k) => (
                  <View key={['omw', 'gw', 'ogw'][k]}>
                    {cell(pct(v), 58 * w, false, me ? colors.ink : sub)}
                  </View>
                ))}
          </View>
        )
      })}
    </View>
  )
}
