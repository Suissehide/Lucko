import {
  Banner,
  Button,
  Chip,
  ConfirmDialog,
  Countdown,
  colors,
  EmptyState,
  ListCard,
  Note,
  PageTitle,
  PairingRow,
  Panel,
  ScorePicker,
  SkeletonCard,
  StatusPill,
  TextField,
  TextLink,
  Toggle,
  Typography,
} from '@lucko/design-system'
import {
  recommendedRounds,
  resultScore,
  scoreToResult,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STRUCTURE_LABELS,
  TOURNAMENT_STRUCTURES,
  type TournamentOrga,
} from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { Pause, Play, Plus, QrCode, Trophy, Tv, Users } from 'lucide-react-native'
import { type ReactNode, useRef, useState } from 'react'
import { Linking, Platform, useWindowDimensions, View } from 'react-native'
import { PenaltyPanel } from '@/components/tournament/PenaltyPanel'
import { QrCheckIn } from '@/components/tournament/QrCheckIn'
import {
  matchScore,
  matchStatus,
  nextAction,
  PodRow,
  roundLabel,
  StandingsTable,
  useRoundSeconds,
} from '@/components/tournament/TournamentParts'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { eventWhen } from '@/lib/explore'
import { openLeague } from '@/lib/navigation'
import { useMeQuery } from '@/queries/useMe'
import { useTournamentMutations, useTournamentOrgaQuery } from '@/queries/useTournament'

const WIDE = 900
const MINUTES = [30, 40, 50, 60]

type Player = TournamentOrga['players'][number]
type Mutations = ReturnType<typeof useTournamentMutations>

const tvUrl = (token: string) =>
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/tv/${token}`
    : `https://lucko.fr/tv/${token}`

/**
 * Pilotage d'un tournoi par le lieu (LKO-65 à 69), pour le gérant et le staff :
 * avant le début, réglages et check-in ; pendant, minuteur, tables et résultats ; après, le classement final.
 */
export default function VenueTournamentScreen() {
  const { venueId, eventId } = useLocalSearchParams<{ venueId: string; eventId: string }>()
  const wide = useWindowDimensions().width >= WIDE
  const venue = useMeQuery({ required: true })?.venues.find((v) => v.id === venueId)
  const manager = venue?.role === 'MANAGER'
  const query = useTournamentOrgaQuery(venueId, eventId)
  const mutations = useTournamentMutations(venueId, eventId)
  const data = query.data
  // Le check-in par QR affiche son erreur dans son propre panneau.
  const { qrCheckIn: _qr, ...others } = mutations
  const error = Object.values(others).find((m) => m.isError)?.error

  return (
    <VenueScreen venueId={venueId} section="tonight" title="Tournoi">
      <PageTitle
        eyebrow={venue?.name ?? 'Mon lieu'}
        title={data?.title ?? 'Tournoi'}
        note={data ? eventWhen(data.startsAt, null) : undefined}
      />
      {error ? (
        <Banner
          tone="err"
          message={error.message}
          onClose={() => {
            for (const m of Object.values(others)) m.reset()
          }}
        />
      ) : null}
      {query.isError ? (
        <Banner
          tone="err"
          message={query.error.message}
          action="Réessayer"
          onAction={() => void query.refetch()}
        />
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <StatusPill
              tone={
                data.status === 'RUNNING' ? 'ok' : data.status === 'FINISHED' ? 'strong' : 'info'
              }
              label={TOURNAMENT_STATUS_LABELS[data.status]}
            />
            <StatusPill
              tone="neutral"
              label={`${TOURNAMENT_STRUCTURE_LABELS[data.structure]}${data.topCut ? ` + top ${data.topCut}` : ''}`}
            />
            {data.league ? <StatusPill tone="info" label={data.league.name} /> : null}
            {data.format ? <StatusPill tone="neutral" label={data.format} /> : null}
            <StatusPill
              tone={data.ranked ? 'warn' : 'neutral'}
              label={data.ranked ? 'Classé · LK ×1,5' : 'Non classé'}
            />
          </View>
          {data.status === 'SETUP' ? (
            <Setup data={data} manager={manager} wide={wide} mutations={mutations} />
          ) : data.status === 'RUNNING' ? (
            <Running data={data} manager={manager} wide={wide} mutations={mutations} />
          ) : (
            <Panel title="Classement final">
              <View style={{ gap: 12 }}>
                {data.prizes ? <Note icon={Trophy}>{`Lots : ${data.prizes}`}</Note> : null}
                <StandingsTable
                  standings={data.standings}
                  compact={!wide || data.structure === 'PODS'}
                />
              </View>
            </Panel>
          )}
          {data.status === 'FINISHED' ? null : (
            <PenaltyPanel
              data={data}
              sheet={!wide}
              busy={mutations.penalty.isPending}
              onGive={(input, done) => mutations.penalty.mutate(input, { onSuccess: done })}
            />
          )}
          <LeaguePanel data={data} manager={manager} mutations={mutations} />
          <TvPanel data={data} manager={manager} mutations={mutations} />
        </>
      )}
    </VenueScreen>
  )
}

// * AVANT LE DÉBUT

function Setup({
  data,
  manager,
  wide,
  mutations,
}: {
  data: TournamentOrga
  manager: boolean
  wide: boolean
  mutations: Mutations
}) {
  const { settings, updatePlayer, start, qrCheckIn } = mutations
  const [prizes, setPrizes] = useState(data.prizes ?? '')
  const [scanning, setScanning] = useState(false)
  // Pour nommer le joueur que le dernier scan vient de pointer
  const checkedBefore = useRef(new Set<string>())
  const [starting, setStarting] = useState(false)
  const registered = data.players.filter((p) => p.status === 'REGISTERED')
  const checked = registered.filter((p) => p.checkedIn)
  const missingDecklists = data.decklistRequired ? checked.filter((p) => !p.decklist).length : 0
  const auto = recommendedRounds(Math.max(checked.length, 2))
  const busy = settings.isPending

  return (
    <>
      <Panel title="Réglages">
        <View style={{ gap: 16 }}>
          {!manager ? (
            <Note>Seul le gérant change les réglages ; tu peux pointer les joueurs.</Note>
          ) : null}
          <Choice label="Déroulé">
            {TOURNAMENT_STRUCTURES.map((key) => (
              <Chip
                key={key}
                label={TOURNAMENT_STRUCTURE_LABELS[key]}
                active={data.structure === key}
                color={colors.event}
                onPress={() => manager && !busy && settings.mutate({ structure: key })}
              />
            ))}
          </Choice>
          {data.structure === 'SWISS' ? (
            <Choice label="Phase finale">
              {([0, 4, 8] as const).map((n) => (
                <Chip
                  key={n}
                  label={n ? `Top ${n}` : 'Aucune'}
                  active={data.topCut === n}
                  color={colors.event}
                  onPress={() => manager && !busy && settings.mutate({ topCut: n })}
                />
              ))}
            </Choice>
          ) : null}
          {data.structure === 'PODS' ? null : (
            <Choice label="Format des LK">
              {data.formats.length ? (
                data.formats.map((f) => (
                  <Chip
                    key={f.id}
                    label={f.label}
                    active={data.formatId === f.id}
                    color={colors.event}
                    onPress={() => manager && !busy && settings.mutate({ formatId: f.id })}
                  />
                ))
              ) : (
                <Typography variant="small">
                  Le jeu de l’événement n’a pas de format classé : le tournoi ne compte pas pour les
                  LK.
                </Typography>
              )}
            </Choice>
          )}
          {data.structure === 'ELIMINATION' ? (
            <Typography variant="small">
              {`Bracket de ${checked.length} joueurs : ${data.roundsTotal} tours. Têtes de série tirées au sort ; si l’effectif n’est pas une puissance de 2, les premières passent le premier tour.`}
            </Typography>
          ) : (
            <Choice label={data.structure === 'SWISS' ? 'Rondes suisses' : 'Rondes'}>
              <Chip
                label={`Auto · ${data.structure === 'PODS' ? 3 : auto}`}
                active={data.roundsPlanned === null}
                color={colors.event}
                onPress={() => manager && !busy && settings.mutate({ roundsPlanned: null })}
              />
              {(data.structure === 'PODS' ? [2, 3, 4, 5] : [3, 4, 5, 6, 7]).map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  active={data.roundsPlanned === n}
                  color={colors.event}
                  onPress={() => manager && !busy && settings.mutate({ roundsPlanned: n })}
                />
              ))}
            </Choice>
          )}
          <Choice label="Durée d’une ronde">
            {MINUTES.map((m) => (
              <Chip
                key={m}
                label={`${m} min`}
                active={data.roundMinutes === m}
                color={colors.event}
                onPress={() => manager && !busy && settings.mutate({ roundMinutes: m })}
              />
            ))}
          </Choice>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
            {data.structure === 'PODS' ? null : (
              <Labelled label="Compte pour les LK">
                <Toggle
                  label="Compte pour les LK"
                  value={data.ranked}
                  onChange={(ranked) => manager && settings.mutate({ ranked })}
                />
              </Labelled>
            )}
            <Labelled label="Decklist obligatoire">
              <Toggle
                label="Decklist obligatoire"
                value={data.decklistRequired}
                onChange={(decklistRequired) => manager && settings.mutate({ decklistRequired })}
              />
            </Labelled>
          </View>
          <View style={{ gap: 8 }}>
            <TextField
              label="Lots"
              value={prizes}
              onChangeText={setPrizes}
              disabled={!manager}
              placeholder="1er : display, 2e et 3e : 6 boosters, lot de participation"
              help="Affichés aux joueurs et sur l’écran TV"
            />
            {manager && prizes !== (data.prizes ?? '') ? (
              <View style={{ alignSelf: 'flex-start' }}>
                <Button
                  small
                  kind="ink"
                  label="Enregistrer les lots"
                  onPress={() => settings.mutate({ prizes })}
                />
              </View>
            ) : null}
          </View>
        </View>
      </Panel>

      <Panel
        title={`Check-in · ${checked.length} / ${registered.length}`}
        right={
          <Button
            small
            kind={scanning ? 'ink' : 'ghost'}
            icon={QrCode}
            label={scanning ? 'Fermer le scan' : 'Scanner un QR'}
            onPress={() => {
              qrCheckIn.reset()
              setScanning(!scanning)
            }}
          />
        }
      >
        {scanning ? (
          <View style={{ marginBottom: 14 }}>
            <QrCheckIn
              busy={qrCheckIn.isPending}
              error={qrCheckIn.error?.message}
              done={
                qrCheckIn.isSuccess
                  ? (qrCheckIn.data.players.find(
                      (p) => p.checkedIn && !checkedBefore.current.has(p.id),
                    )?.pseudo ?? 'Le joueur')
                  : undefined
              }
              onScan={(token) => {
                checkedBefore.current = new Set(checked.map((p) => p.id))
                qrCheckIn.mutate(token)
              }}
              onNext={() => qrCheckIn.reset()}
            />
          </View>
        ) : null}
        {data.players.length === 0 ? (
          <EmptyState
            dashed
            icon={<Users size={28} color={colors.ink} strokeWidth={2.5} />}
            title="Pas encore d’inscrit"
            text="Les joueurs s’inscrivent depuis la fiche de l’événement."
          />
        ) : (
          <ListCard>
            {data.players.map((player, i) => (
              <PlayerRow
                key={player.id}
                player={player}
                decklistRequired={data.decklistRequired}
                last={i === data.players.length - 1}
                wide={wide}
                onChange={(body) => updatePlayer.mutate({ userId: player.id, ...body })}
              />
            ))}
          </ListCard>
        )}
      </Panel>

      {manager ? (
        <View style={{ gap: 8 }}>
          {missingDecklists ? (
            <Note tone="rating">
              {`${missingDecklists} joueur${missingDecklists > 1 ? 's pointés n’ont' : ' pointé n’a'} pas déposé de decklist.`}
            </Note>
          ) : null}
          <View style={{ alignSelf: 'flex-start' }}>
            <Button
              kind="venue"
              icon={Play}
              label={`Lancer la ronde 1 · ${checked.length} joueurs`}
              disabled={checked.length < 2 || start.isPending}
              onPress={() => setStarting(true)}
            />
          </View>
        </View>
      ) : null}
      <ConfirmDialog
        visible={starting}
        title="Lancer le tournoi ?"
        message={`${checked.length} joueurs pointés, ${data.structure === 'ELIMINATION' ? `${data.roundsTotal} tours d’élimination` : `${data.roundsTotal} rondes`} de ${data.roundMinutes} min. Les inscrits non pointés ne seront pas appariés, et les réglages seront figés.`}
        confirmLabel="Lancer"
        cancelLabel="Pas encore"
        destructive={false}
        sheet={!wide}
        onCancel={() => setStarting(false)}
        onConfirm={() => start.mutate(undefined, { onSettled: () => setStarting(false) })}
      />
    </>
  )
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Typography variant="label">{label}</Typography>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  )
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {children}
      <Typography weight={600}>{label}</Typography>
    </View>
  )
}

function PlayerRow({
  player,
  decklistRequired,
  last,
  wide,
  onChange,
}: {
  player: Player
  decklistRequired: boolean
  last: boolean
  wide: boolean
  onChange: (body: { checkedIn?: boolean; paid?: boolean }) => void
}) {
  const [open, setOpen] = useState(false)
  const waitlisted = player.status === 'WAITLISTED'
  return (
    <View
      style={{
        padding: 14,
        gap: 10,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.line,
      }}
    >
      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'flex-start',
          gap: 12,
        }}
      >
        <View style={{ flex: wide ? 1 : undefined, gap: 4 }}>
          <Typography weight={700}>{player.pseudo}</Typography>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {waitlisted ? <StatusPill tone="neutral" label="Liste d’attente" /> : null}
            {player.decklist ? (
              <TextLink
                label={open ? 'Masquer la decklist' : 'Voir la decklist'}
                onPress={() => setOpen(!open)}
              />
            ) : decklistRequired && !waitlisted ? (
              <StatusPill tone="warn" label="Decklist manquante" />
            ) : null}
          </View>
        </View>
        {waitlisted ? null : (
          <View style={{ flexDirection: 'row', gap: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Toggle
                label={`${player.pseudo} pointé`}
                value={player.checkedIn}
                onChange={(checkedIn) => onChange({ checkedIn })}
              />
              <Typography variant="small" weight={600}>
                Pointé
              </Typography>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Toggle
                label={`${player.pseudo} a payé`}
                value={player.paid}
                onChange={(paid) => onChange({ paid })}
              />
              <Typography variant="small" weight={600}>
                Payé sur place
              </Typography>
            </View>
          </View>
        )}
      </View>
      {open && player.decklist ? (
        <View
          style={{
            backgroundColor: colors.cream,
            borderRadius: 8,
            padding: 12,
          }}
        >
          <Typography variant="small" style={{ color: colors.ink, fontFamily: 'monospace' }}>
            {player.decklist}
          </Typography>
        </View>
      ) : null}
    </View>
  )
}

// * PENDANT LE TOURNOI

function Running({
  data,
  manager,
  wide,
  mutations,
}: {
  data: TournamentOrga
  manager: boolean
  wide: boolean
  mutations: Mutations
}) {
  const { timer, result, nextRound, close, drop, podResult } = mutations
  const round = data.currentRound
  const seconds = useRoundSeconds(round)
  const [editing, setEditing] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [dropping, setDropping] = useState<Player | null>(null)
  if (!round) return null
  const paused = round.pausedRemainingSec !== null
  const pending =
    round.matches.filter((m) => m.b && !m.validated).length +
    round.pods.filter((p) => !p.validated).length
  const next = nextAction(data)
  const last = next === null
  const elimination = round.phase === 'ELIMINATION'
  const pods = data.structure === 'PODS'
  const active = data.players.filter((p) => p.checkedIn && !p.dropped)

  return (
    <>
      <Panel title={roundLabel(round, data.roundsTotal)}>
        <View style={{ gap: 14 }}>
          <Countdown
            variant="clock"
            seconds={seconds ?? 0}
            total={data.roundMinutes * 60}
            label={paused ? 'En pause' : 'Temps restant'}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {paused ? (
              <Button
                small
                kind="venue"
                icon={Play}
                label={seconds === data.roundMinutes * 60 ? 'Lancer le chrono' : 'Reprendre'}
                onPress={() => timer.mutate({ action: 'resume' })}
              />
            ) : (
              <Button
                small
                kind="ink"
                icon={Pause}
                label="Pause"
                onPress={() => timer.mutate({ action: 'pause' })}
              />
            )}
            <Button
              small
              kind="ghost"
              icon={Plus}
              label="5 min"
              onPress={() => timer.mutate({ action: 'add', minutes: 5 })}
            />
            <Button
              small
              kind="ghost"
              label="Recommencer"
              onPress={() => timer.mutate({ action: 'restart' })}
            />
          </View>
        </View>
      </Panel>

      <Panel
        title={`Tables · ${pending ? `${pending} résultat${pending > 1 ? 's' : ''} attendu${pending > 1 ? 's' : ''}` : 'tout est saisi'}`}
      >
        <View style={{ gap: 8 }}>
          {round.pods.map((pod) => (
            <View key={pod.id} style={{ gap: 8 }}>
              <PodRow
                pod={pod}
                action={{
                  label: editing === pod.id ? 'Fermer' : pod.validated ? 'Corriger' : 'Saisir',
                  onPress: () => setEditing(editing === pod.id ? null : pod.id),
                }}
              />
              {editing === pod.id ? (
                <PodEditor
                  pod={pod}
                  busy={podResult.isPending}
                  onSave={(body) =>
                    podResult.mutate(
                      { podId: pod.id, ...body },
                      { onSuccess: () => setEditing(null) },
                    )
                  }
                />
              ) : null}
            </View>
          ))}
          {round.matches.map((m) => {
            const status = matchStatus(m)
            return (
              <View key={m.id} style={{ gap: 8 }}>
                <PairingRow
                  variant={wide ? 'orga' : 'list'}
                  table={m.table}
                  a={m.a.pseudo}
                  b={m.b?.pseudo}
                  score={matchScore(m)}
                  status={status}
                  action={
                    m.b
                      ? {
                          label: editing === m.id ? 'Fermer' : m.validated ? 'Corriger' : 'Saisir',
                          onPress: () => setEditing(editing === m.id ? null : m.id),
                        }
                      : undefined
                  }
                />
                {!wide && m.b ? (
                  <View style={{ alignSelf: 'flex-end', paddingHorizontal: 4 }}>
                    <TextLink
                      label={
                        editing === m.id
                          ? 'Fermer'
                          : m.validated
                            ? `Corriger la table ${m.table}`
                            : `Saisir le score de la table ${m.table}`
                      }
                      onPress={() => setEditing(editing === m.id ? null : m.id)}
                    />
                  </View>
                ) : null}
                {m.disputed && editing !== m.id ? (
                  <Typography variant="small" style={{ color: colors.room }}>
                    {`Litige : ${m.a.pseudo} et ${m.b?.pseudo} ne déclarent pas le même score. Tranche en saisissant le bon.`}
                  </Typography>
                ) : null}
                {editing === m.id && m.b ? (
                  <View style={{ gap: 6, paddingHorizontal: 4 }}>
                    <Typography variant="small">
                      {`Score de ${m.a.pseudo} contre ${m.b.pseudo}`}
                      {m.report
                        ? ` · déclaré par ${m.report.byId === m.a.id ? m.a.pseudo : m.b.pseudo} : ${resultScore(m.report)}`
                        : ''}
                    </Typography>
                    <ScorePicker
                      bestOf={3}
                      allowDraw={!elimination}
                      wide={wide}
                      value={resultScore(m)}
                      onChange={(score) =>
                        result.mutate(
                          { matchId: m.id, ...scoreToResult(score) },
                          { onSuccess: () => setEditing(null) },
                        )
                      }
                    />
                  </View>
                ) : null}
              </View>
            )
          })}
        </View>
      </Panel>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {last ? (
          manager ? (
            <Button
              kind="venue"
              icon={Trophy}
              label="Clôturer le tournoi"
              disabled={pending > 0}
              onPress={() => setClosing(true)}
            />
          ) : null
        ) : (
          <Button
            kind="venue"
            label={next}
            disabled={pending > 0 || nextRound.isPending}
            onPress={() => nextRound.mutate()}
          />
        )}
        {!last && manager && !elimination ? (
          <Button
            kind="ghost"
            label="Clôturer maintenant"
            disabled={pending > 0}
            onPress={() => setClosing(true)}
          />
        ) : null}
      </View>
      {pending ? (
        <Typography variant="small">
          Saisis tous les résultats de la ronde avant de passer à la suite.
        </Typography>
      ) : null}

      <Panel title={elimination ? 'Classement du suisse' : 'Classement provisoire'}>
        <StandingsTable standings={data.standings} compact={!wide || pods} />
      </Panel>

      <Panel title={`Joueurs en lice · ${active.length}`}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.players
            .filter((p) => p.checkedIn)
            .map((p) =>
              p.dropped ? (
                <StatusPill key={p.id} tone="neutral" label={`${p.pseudo} · drop`} />
              ) : (
                <Chip key={p.id} label={`${p.pseudo} · drop`} onPress={() => setDropping(p)} />
              ),
            )}
        </View>
      </Panel>

      <ConfirmDialog
        visible={closing}
        title="Clôturer le tournoi ?"
        message={
          data.ranked
            ? 'Le classement est figé et les LK des joueurs sont mis à jour (×1,5). Impossible de revenir en arrière.'
            : 'Le classement est figé. Impossible de revenir en arrière.'
        }
        confirmLabel="Clôturer"
        destructive={false}
        sheet={!wide}
        onCancel={() => setClosing(false)}
        onConfirm={() => close.mutate(undefined, { onSettled: () => setClosing(false) })}
      />
      <ConfirmDialog
        visible={dropping !== null}
        title={`Retirer ${dropping?.pseudo ?? ''} du tournoi ?`}
        message="Le joueur n’est plus apparié aux rondes suivantes ; ses résultats restent au classement."
        confirmLabel="Retirer"
        sheet={!wide}
        onCancel={() => setDropping(null)}
        onConfirm={() => {
          if (dropping) drop.mutate(dropping.id, { onSettled: () => setDropping(null) })
        }}
      />
    </>
  )
}

// * LIGUE

/** Ligue maison (LKO-70) : le gérant rattache le tournoi ; sa place compte au classement de la ligue. */
function LeaguePanel({
  data,
  manager,
  mutations,
}: {
  data: TournamentOrga
  manager: boolean
  mutations: Mutations
}) {
  if (!data.league && !data.leagues.length) return null
  return (
    <Panel
      title="Ligue"
      right={
        data.league ? (
          <TextLink
            label="Classement de la ligue"
            onPress={() => openLeague(data.league?.id as string)}
          />
        ) : undefined
      }
    >
      <View style={{ gap: 10 }}>
        <Typography variant="small">
          À la clôture, les points du tournoi s’ajoutent au classement de la ligue.
        </Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip
            label="Hors ligue"
            active={!data.league}
            color={colors.venue}
            onPress={() => manager && mutations.settings.mutate({ leagueId: null })}
          />
          {data.leagues.map((l) => (
            <Chip
              key={l.id}
              label={l.name}
              active={data.league?.id === l.id}
              color={colors.venue}
              onPress={() => manager && mutations.settings.mutate({ leagueId: l.id })}
            />
          ))}
        </View>
      </View>
    </Panel>
  )
}

// * ÉCRAN TV

function TvPanel({
  data,
  manager,
  mutations,
}: {
  data: TournamentOrga
  manager: boolean
  mutations: Mutations
}) {
  const url = tvUrl(data.tvToken)
  return (
    <Panel title="Écran TV">
      <View style={{ gap: 10 }}>
        <Typography variant="small">
          Ouvre ce lien sur l’écran de la salle : appariements, minuteur et classement, sans compte.
          Il ne montre que les pseudos.
        </Typography>
        <Typography weight={600} selectable>
          {url}
        </Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button
            small
            kind="ink"
            icon={Tv}
            label="Ouvrir l’écran TV"
            onPress={() => void Linking.openURL(url)}
          />
          {manager ? (
            <Button
              small
              kind="ghost"
              label="Nouveau lien"
              onPress={() => mutations.tvToken.mutate()}
            />
          ) : null}
        </View>
      </View>
    </Panel>
  )
}

/** Résultat d'un pod : la place de chaque joueur (ex æquo permis), ou partie nulle. */
function PodEditor({
  pod,
  busy,
  onSave,
}: {
  pod: TournamentOrga['rounds'][number]['pods'][number]
  busy: boolean
  onSave: (body: { draw: boolean; places: number[] | null }) => void
}) {
  const [places, setPlaces] = useState<(number | null)[]>(pod.seats.map((s) => s.place))
  const ready = places.every((p) => p !== null) && places.includes(1)
  return (
    <View style={{ gap: 10, paddingHorizontal: 4 }}>
      {pod.seats.map((seat, i) => (
        <View
          key={seat.id}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
        >
          <Typography weight={700} style={{ width: 110 }}>
            {seat.pseudo}
          </Typography>
          {pod.seats.map((other, k) => (
            <Chip
              key={other.id}
              label={k === 0 ? '1er' : `${k + 1}e`}
              active={places[i] === k + 1}
              color={k === 0 ? colors.rating : colors.event}
              onPress={() => setPlaces(places.map((p, j) => (j === i ? k + 1 : p)))}
            />
          ))}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button
          small
          kind="venue"
          label="Valider les places"
          disabled={busy || !ready}
          onPress={() => onSave({ draw: false, places: places as number[] })}
        />
        <Button
          small
          kind="ghost"
          label="Partie nulle"
          disabled={busy}
          onPress={() => onSave({ draw: true, places: null })}
        />
      </View>
    </View>
  )
}
