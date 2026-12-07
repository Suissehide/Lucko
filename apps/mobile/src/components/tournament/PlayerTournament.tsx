import {
  Banner,
  Button,
  ConfirmDialog,
  Countdown,
  Note,
  PairingRow,
  Panel,
  StatusPill,
  TextField,
  TextLink,
  Typography,
} from '@lucko/design-system'
import { DECKLIST_MAX, TOURNAMENT_STATUS_LABELS } from '@lucko/shared'
import { Trophy } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { useTournamentPlayerMutations, useTournamentPlayerQuery } from '@/queries/useTournament'
import {
  matchScore,
  matchStatus,
  roundLabel,
  StandingsTable,
  useRoundSeconds,
} from './TournamentParts'

/**
 * Le tournoi vu par un joueur, sur la fiche de l'événement (LKO-65 à 67) : decklist avant le début,
 * puis ma table, mon adversaire, le minuteur et le classement en direct.
 */
export function PlayerTournament({ eventId, meId }: { eventId: string; meId?: string }) {
  const { data } = useTournamentPlayerQuery(eventId)
  const { decklist, drop } = useTournamentPlayerMutations(eventId)
  const seconds = useRoundSeconds(data?.currentRound)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [dropping, setDropping] = useState(false)
  if (!data) return null
  const me = data.me
  const round = data.currentRound
  const error = decklist.error ?? drop.error

  return (
    <Panel
      title="Tournoi"
      right={<StatusPill tone="info" label={TOURNAMENT_STATUS_LABELS[data.status]} />}
    >
      <View style={{ gap: 14 }}>
        <Typography variant="small">
          {[
            'Rondes suisses',
            `${data.roundsTotal} rondes de ${data.roundMinutes} min`,
            data.format,
            data.ranked ? 'compte pour les LK (×1,5)' : 'non classé',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
        {data.prizes ? <Note icon={Trophy}>{`Lots : ${data.prizes}`}</Note> : null}
        {error ? (
          <Banner
            tone="err"
            message={error.message}
            onClose={() => {
              decklist.reset()
              drop.reset()
            }}
          />
        ) : null}

        {data.status === 'SETUP' && me ? (
          <>
            <Note tone={me.checkedIn ? 'plain' : 'rating'}>
              {me.checkedIn
                ? 'Tu es pointé : l’orga t’appariera dès le début de la ronde 1.'
                : 'Passe voir l’orga à ton arrivée pour te faire pointer, sinon tu ne seras pas apparié.'}
            </Note>
            {data.decklistRequired || me.decklist ? (
              <View style={{ gap: 8 }}>
                <Typography variant="label">
                  {data.decklistRequired ? 'Decklist (obligatoire)' : 'Decklist'}
                </Typography>
                {editing ? (
                  <>
                    <TextField
                      multiline
                      value={text}
                      onChangeText={setText}
                      placeholder={'4 Lightning Bolt\n4 Monastery Swiftspear\n…'}
                      help={`Visible par l’orga seulement · ${text.length} / ${DECKLIST_MAX}`}
                      numberOfLines={8}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button
                        small
                        kind="ink"
                        label="Enregistrer"
                        disabled={decklist.isPending}
                        onPress={() =>
                          decklist.mutate(text, { onSuccess: () => setEditing(false) })
                        }
                      />
                      <Button
                        small
                        kind="ghost"
                        label="Annuler"
                        onPress={() => setEditing(false)}
                      />
                    </View>
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    <StatusPill
                      tone={me.decklist ? 'ok' : 'warn'}
                      label={me.decklist ? 'Decklist déposée' : 'Decklist à déposer'}
                    />
                    <TextLink
                      label={me.decklist ? 'Modifier' : 'Déposer ma decklist'}
                      onPress={() => {
                        setText(me.decklist ?? '')
                        setEditing(true)
                      }}
                    />
                  </View>
                )}
              </View>
            ) : null}
          </>
        ) : null}

        {round && data.status === 'RUNNING' ? (
          <>
            <Countdown
              variant="clock"
              seconds={seconds ?? 0}
              total={data.roundMinutes * 60}
              label={roundLabel(round, data.roundsTotal)}
            />
            {me?.match ? (
              <View style={{ gap: 6 }}>
                <Typography variant="label">Ma table</Typography>
                <PairingRow
                  table={me.match.table}
                  a={me.match.a.pseudo}
                  b={me.match.b?.pseudo}
                  score={me.match.validated || !me.match.b ? matchScore(me.match) : undefined}
                  status={matchStatus(me.match)}
                />
                {me.match.b && !me.match.validated ? (
                  <Typography variant="small">
                    À la fin du match, donnez votre score à l’orga : il le saisit pour la table.
                  </Typography>
                ) : null}
              </View>
            ) : me?.dropped ? (
              <Note tone="plain">
                Tu as quitté le tournoi : tes résultats restent au classement.
              </Note>
            ) : null}
          </>
        ) : null}

        {data.standings.length && data.status !== 'SETUP' ? (
          <View style={{ gap: 6 }}>
            <Typography variant="label">
              {data.status === 'FINISHED' ? 'Classement final' : 'Classement'}
            </Typography>
            <StandingsTable standings={data.standings} compact highlight={meId} />
          </View>
        ) : null}

        {data.status === 'RUNNING' && me && !me.dropped ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <TextLink label="Abandonner le tournoi (drop)" onPress={() => setDropping(true)} />
          </View>
        ) : null}
      </View>
      <ConfirmDialog
        visible={dropping}
        title="Abandonner le tournoi ?"
        message="Tu ne seras plus apparié aux rondes suivantes. Préviens l’orga si ton match en cours n’est pas fini."
        confirmLabel="Abandonner"
        sheet
        onCancel={() => setDropping(false)}
        onConfirm={() => drop.mutate(undefined, { onSettled: () => setDropping(false) })}
      />
    </Panel>
  )
}
