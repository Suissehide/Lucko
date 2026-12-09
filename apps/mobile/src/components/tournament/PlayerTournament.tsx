import {
  Banner,
  Button,
  ConfirmDialog,
  Countdown,
  colors,
  Note,
  PairingRow,
  Panel,
  ScorePicker,
  StatusPill,
  TextField,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  DECKLIST_MAX,
  PENALTY_LABELS,
  resultScore,
  scoreToResult,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STRUCTURE_LABELS,
  type TournamentMatch,
  type TournamentReportInput,
} from '@lucko/shared'
import { Trophy } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { openLeague } from '@/lib/navigation'
import { useTournamentPlayerMutations, useTournamentPlayerQuery } from '@/queries/useTournament'
import {
  matchScore,
  matchStatus,
  PodRow,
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
  const { decklist, drop, report, confirm } = useTournamentPlayerMutations(eventId)
  const seconds = useRoundSeconds(data?.currentRound)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [dropping, setDropping] = useState(false)
  if (!data) return null
  const me = data.me
  const round = data.currentRound
  const error = decklist.error ?? drop.error ?? report.error ?? confirm.error

  return (
    <Panel
      title="Tournoi"
      right={<StatusPill tone="info" label={TOURNAMENT_STATUS_LABELS[data.status]} />}
    >
      <View style={{ gap: 14 }}>
        <Typography variant="small">
          {[
            `${TOURNAMENT_STRUCTURE_LABELS[data.structure]}${data.topCut ? ` + top ${data.topCut}` : ''}`,
            `${data.roundsTotal} rondes de ${data.roundMinutes} min`,
            data.format,
            data.ranked ? 'compte pour les LK (×1,5)' : 'non classé',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
        {data.prizes ? <Note icon={Trophy}>{`Lots : ${data.prizes}`}</Note> : null}
        {data.league ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <TextLink
              label={`Compte pour la ${data.league.name}`}
              onPress={() => openLeague(data.league?.id as string)}
            />
          </View>
        ) : null}
        {me?.penalties.length ? (
          <View style={{ gap: 6 }}>
            <Typography variant="label">Mes pénalités</Typography>
            {me.penalties.map((p) => (
              <Note key={`${p.kind}-${p.round}-${p.reason}`} tone="room">
                {`${PENALTY_LABELS[p.kind]}${p.round ? ` (ronde ${p.round})` : ''} : ${p.reason}`}
              </Note>
            ))}
          </View>
        ) : null}
        {error ? (
          <Banner
            tone="err"
            message={error.message}
            onClose={() => {
              decklist.reset()
              drop.reset()
              report.reset()
              confirm.reset()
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
                <Typography variant="label">
                  {round.phase === 'ELIMINATION' ? `Ma table · ${round.label}` : 'Ma table'}
                </Typography>
                <PairingRow
                  table={me.match.table}
                  a={me.match.a.pseudo}
                  b={me.match.b?.pseudo}
                  score={me.match.validated || !me.match.b ? matchScore(me.match) : undefined}
                  status={matchStatus(me.match)}
                />
                {me.match.b && !me.match.validated && meId ? (
                  <ScoreReport
                    match={me.match}
                    meId={meId}
                    elimination={round.phase === 'ELIMINATION'}
                    busy={report.isPending || confirm.isPending}
                    onReport={(body) => report.mutate(body)}
                    onConfirm={(agree) => confirm.mutate(agree)}
                  />
                ) : null}
              </View>
            ) : me?.pod ? (
              <View style={{ gap: 6 }}>
                <Typography variant="label">Ma table</Typography>
                <PodRow pod={me.pod} highlight={meId} />
                {me.pod.validated ? null : (
                  <Typography variant="small">
                    À la fin de la partie, l’orga saisit la place de chacun.
                  </Typography>
                )}
              </View>
            ) : round.phase === 'ELIMINATION' && me && !me.dropped ? (
              <Note tone="plain">
                {data.topCut
                  ? `Tu n’es pas dans le top ${data.topCut} : merci d’avoir joué !`
                  : 'Tu es éliminé : merci d’avoir joué !'}
              </Note>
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
            {data.status === 'RUNNING' && round?.phase === 'ELIMINATION' ? (
              <Typography variant="small">
                Classement du suisse ; le bracket décide du podium.
              </Typography>
            ) : null}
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

/**
 * Déclarer le score de ma table (LKO-67), de mon point de vue. Quand l'adversaire a déclaré, je
 * confirme ou je conteste ; en cas de désaccord, l'orga tranche.
 */
function ScoreReport({
  match,
  meId,
  elimination,
  busy,
  onReport,
  onConfirm,
}: {
  match: TournamentMatch
  meId: string
  elimination: boolean
  busy: boolean
  onReport: (body: TournamentReportInput) => void
  onConfirm: (agree: boolean) => void
}) {
  const isA = match.a.id === meId
  const opponent = (isA ? match.b?.pseudo : match.a.pseudo) ?? 'ton adversaire'
  // Score vu de mon côté : « mes manches - les siennes »
  const mine = (r: { winsA: number; winsB: number; draws: number }) =>
    resultScore(isA ? r : { ...r, winsA: r.winsB, winsB: r.winsA })
  const [changing, setChanging] = useState(false)

  if (match.disputed)
    return (
      <Note tone="room">
        {`Vous n’avez pas déclaré le même score, ${opponent} et toi : l’orga va trancher.`}
      </Note>
    )
  const report = match.report
  if (report && report.byId !== meId && !changing)
    return (
      <View style={{ gap: 8 }}>
        <Typography>
          {`${opponent} déclare ${mine(report) === 'Nul' ? 'un match nul' : `${mine(report)} pour toi`}. C’est bien ça ?`}
        </Typography>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button
            small
            kind="venue"
            label="Confirmer"
            disabled={busy}
            onPress={() => onConfirm(true)}
          />
          <Button
            small
            kind="ghost"
            label="Ce n’est pas le bon score"
            disabled={busy}
            onPress={() => setChanging(true)}
          />
        </View>
      </View>
    )
  return (
    <View style={{ gap: 8 }}>
      <Typography variant="small" style={{ color: colors.ink }}>
        {report?.byId === meId
          ? `Score déclaré : ${mine(report)}. En attente de ${opponent}.`
          : 'Fin du match ? Déclare le score de ton côté : tes manches, puis les siennes.'}
      </Typography>
      <ScorePicker
        bestOf={3}
        allowDraw={!elimination}
        value={report?.byId === meId ? mine(report) : null}
        onChange={(score) => {
          const r = scoreToResult(score)
          onReport({ mine: r.winsA, theirs: r.winsB, draws: r.draws })
          setChanging(false)
        }}
      />
    </View>
  )
}
