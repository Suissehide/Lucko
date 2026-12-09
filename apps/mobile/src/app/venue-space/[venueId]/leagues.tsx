import {
  Banner,
  Button,
  ConfirmDialog,
  colors,
  EmptyState,
  ListCard,
  ListRow,
  PageTitle,
  Panel,
  SkeletonCard,
  StatusPill,
  TextField,
  Typography,
} from '@lucko/design-system'
import { DEFAULT_LEAGUE_SCORING, type LeagueSummary } from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { Plus, Trophy } from 'lucide-react-native'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { shortDay } from '@/lib/explore'
import { openLeague } from '@/lib/navigation'
import { useLeagueMutations, useVenueLeaguesQuery } from '@/queries/useLeagues'
import { useMeQuery } from '@/queries/useMe'

const WIDE = 900
const day = (d: string) => shortDay(`${d}T12:00:00Z`)
const today = () => new Date().toISOString().slice(0, 10)
const inWeeks = (weeks: number) =>
  new Date(Date.now() + weeks * 7 * 86_400_000).toISOString().slice(0, 10)

/**
 * Ligues maison du lieu (LKO-70) : le gérant crée une ligue sur plusieurs semaines, rattache ses
 * tournois depuis leur écran de pilotage, et clôture la ligue une fois la dernière soirée jouée.
 */
export default function VenueLeaguesScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const wide = useWindowDimensions().width >= WIDE
  const venue = useMeQuery({ required: true })?.venues.find((v) => v.id === venueId)
  const leagues = useVenueLeaguesQuery(venueId)
  const { create, close } = useLeagueMutations(venueId)
  const [creating, setCreating] = useState(false)
  const [closing, setClosing] = useState<LeagueSummary | null>(null)

  return (
    <VenueScreen venueId={venueId} section="leagues">
      <PageTitle eyebrow={venue?.name ?? 'Mon lieu'} title="Ligues" />
      <Typography variant="small">
        Une ligue cumule les points de plusieurs tournois : participation, victoires et place
        finale. Rattache chaque tournoi depuis son écran de pilotage.
      </Typography>
      {close.error ? (
        <Banner tone="err" message={close.error.message} onClose={() => close.reset()} />
      ) : null}
      {creating ? (
        <LeagueForm
          busy={create.isPending}
          error={create.error?.message}
          onCancel={() => {
            create.reset()
            setCreating(false)
          }}
          onSave={(body) => create.mutate(body, { onSuccess: () => setCreating(false) })}
        />
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button
            kind="venue"
            icon={Plus}
            label="Nouvelle ligue"
            onPress={() => setCreating(true)}
          />
        </View>
      )}

      {leagues.isError ? (
        <Banner
          tone="err"
          message={leagues.error.message}
          action="Réessayer"
          onAction={() => void leagues.refetch()}
        />
      ) : !leagues.data ? (
        <SkeletonCard />
      ) : leagues.data.length === 0 ? (
        <EmptyState
          dashed
          icon={<Trophy size={28} color={colors.ink} strokeWidth={2.5} />}
          title="Pas encore de ligue"
          text="Une ligue d’hiver, un championnat du mois : les joueurs suivent leur place d’une soirée à l’autre."
        />
      ) : (
        <ListCard>
          {leagues.data.map((l, i) => (
            <ListRow
              key={l.id}
              inset={16}
              title={l.name}
              subtitle={`Du ${day(l.startsOn)} au ${day(l.endsOn)} · ${l.tournaments} tournoi${l.tournaments > 1 ? 's' : ''} · ${l.players} joueur${l.players > 1 ? 's' : ''}`}
              right={
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <StatusPill
                    tone={l.finished ? 'strong' : 'ok'}
                    label={l.finished ? 'Terminée' : 'En cours'}
                  />
                  {wide ? (
                    // Pas de ligne cliquable ici : un bouton ne peut pas en contenir un autre (web)
                    <Button
                      small
                      kind="ghost"
                      label="Classement"
                      onPress={() => openLeague(l.id)}
                    />
                  ) : null}
                  {!l.finished && wide ? (
                    <Button small kind="ghost" label="Clôturer" onPress={() => setClosing(l)} />
                  ) : null}
                </View>
              }
              onPress={wide ? undefined : () => openLeague(l.id)}
              last={i === leagues.data.length - 1}
            />
          ))}
        </ListCard>
      )}
      <ConfirmDialog
        visible={closing !== null}
        title={`Clôturer « ${closing?.name ?? ''} » ?`}
        message="Le classement est figé et la ligue n’accepte plus de tournoi. Tous ses tournois doivent être clôturés."
        confirmLabel="Clôturer"
        destructive={false}
        sheet={!wide}
        onCancel={() => setClosing(null)}
        onConfirm={() => {
          if (closing) close.mutate(closing.id, { onSettled: () => setClosing(null) })
        }}
      />
    </VenueScreen>
  )
}

/** Création d'une ligue : nom, dates, barème (participation, victoire, places), N meilleures soirées. */
function LeagueForm({
  busy,
  error,
  onCancel,
  onSave,
}: {
  busy: boolean
  error?: string
  onCancel: () => void
  onSave: (body: Parameters<ReturnType<typeof useLeagueMutations>['create']['mutate']>[0]) => void
}) {
  const [name, setName] = useState('')
  const [startsOn, setStartsOn] = useState(today())
  const [endsOn, setEndsOn] = useState(inWeeks(8))
  const [participation, setParticipation] = useState(String(DEFAULT_LEAGUE_SCORING.participation))
  const [win, setWin] = useState(String(DEFAULT_LEAGUE_SCORING.win))
  const [places, setPlaces] = useState(DEFAULT_LEAGUE_SCORING.places.join(', '))
  const [bestOf, setBestOf] = useState('')
  const [prizes, setPrizes] = useState('')
  const int = (v: string) => Number.parseInt(v, 10) || 0
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } as const
  const cell = { flexBasis: 160, flexGrow: 1 } as const

  return (
    <Panel title="Nouvelle ligue">
      <View style={{ gap: 14 }}>
        {error ? <Banner tone="err" message={error} /> : null}
        <TextField
          label="Nom"
          value={name}
          onChangeText={setName}
          placeholder="Ligue Lorcana d’hiver"
        />
        <View style={row}>
          <View style={cell}>
            <TextField
              label="Début"
              value={startsOn}
              onChangeText={setStartsOn}
              placeholder="AAAA-MM-JJ"
            />
          </View>
          <View style={cell}>
            <TextField
              label="Fin"
              value={endsOn}
              onChangeText={setEndsOn}
              placeholder="AAAA-MM-JJ"
            />
          </View>
        </View>
        <View style={row}>
          <View style={cell}>
            <TextField
              label="Points par soirée jouée"
              value={participation}
              onChangeText={setParticipation}
              keyboardType="number-pad"
            />
          </View>
          <View style={cell}>
            <TextField
              label="Points par victoire"
              value={win}
              onChangeText={setWin}
              keyboardType="number-pad"
            />
          </View>
        </View>
        <TextField
          label="Points par place finale"
          value={places}
          onChangeText={setPlaces}
          help="Du 1er au dernier récompensé, séparés par des virgules"
        />
        <TextField
          label="Meilleures soirées retenues (facultatif)"
          value={bestOf}
          onChangeText={setBestOf}
          keyboardType="number-pad"
          help="Ex. 5 : seules les 5 meilleures soirées de chaque joueur comptent"
        />
        <TextField
          label="Lots (facultatif)"
          value={prizes}
          onChangeText={setPrizes}
          placeholder="Le champion gagne un display"
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            kind="venue"
            label="Créer la ligue"
            disabled={busy || name.trim().length < 3}
            onPress={() =>
              onSave({
                name,
                gameId: null,
                startsOn,
                endsOn,
                participationPoints: int(participation),
                winPoints: int(win),
                placePoints: places
                  .split(/[,;\s]+/)
                  .filter(Boolean)
                  .map(int)
                  .slice(0, 8),
                bestOf: bestOf.trim() ? int(bestOf) : null,
                prizes,
              })
            }
          />
          <Button kind="ghost" label="Annuler" onPress={onCancel} />
        </View>
      </View>
    </Panel>
  )
}
