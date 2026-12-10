import {
  Banner,
  Button,
  Chip,
  ConfirmDialog,
  colors,
  ListCard,
  ListRow,
  PageTitle,
  Panel,
  SkeletonCard,
  StatStrip,
  TextField,
  Toggle,
  Typography,
} from '@lucko/design-system'
import {
  FILL_TONIGHT_LEAD_MINUTES,
  FILL_TONIGHT_MAX_PER_DAY,
  FILL_TONIGHT_MESSAGE_MAX,
  type FillTonightCampaign,
  type FillTonightInput,
  type FillTonightView,
  formatMinuteOfDay,
  formatTime,
  localDateTime,
} from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { Megaphone } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { shortDay } from '@/lib/explore'
import { openEvent } from '@/lib/navigation'
import { useMeQuery } from '@/queries/useMe'
import {
  useFillTonightPreview,
  useFillTonightQuery,
  useSendFillTonight,
} from '@/queries/useVenueFollow'

const WIDE = 900
const PLACES = [4, 6, 8, 12, 16]
const LENGTHS = [
  { label: '2 h', minutes: 120 },
  { label: '3 h', minutes: 180 },
  { label: 'Jusqu’à la fermeture', minutes: null },
]
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
const hhmm = (minute: number) =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

/** Heures de début possibles : par demi-heure, au moins une heure après maintenant, jusqu'à 23 h. */
function startChoices(nowMinute: number) {
  const first = Math.ceil((nowMinute + FILL_TONIGHT_LEAD_MINUTES) / 30) * 30
  const out: number[] = []
  for (let m = Math.max(first, 17 * 60); m <= 23 * 60 && out.length < 6; m += 30) out.push(m)
  return out
}

/**
 * « Remplir ce soir » (LKO-93) : une soirée creuse ? Le gérant ouvre une soirée pour ce soir et prévient
 * d'un coup ses abonnés et les joueurs proches qui jouent à ses jeux. Une alerte par soir.
 */
export default function FillTonightScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const venue = useMeQuery({ required: true })?.venues.find((v) => v.id === venueId)
  const view = useFillTonightQuery(venueId)

  return (
    <VenueScreen venueId={venueId} section="fill" title="Remplir ce soir">
      <PageTitle eyebrow={venue?.name ?? 'Mon lieu'} title="Remplir ce soir" />
      <Typography variant="small">
        {`Une soirée creuse ? Ouvre une soirée pour ce soir : tes abonnés et les joueurs proches qui jouent à tes jeux reçoivent une notification. Une alerte par soir, ${FILL_TONIGHT_MAX_PER_DAY} au plus par joueur et par jour, jamais tard pour les mineurs.`}
      </Typography>
      {view.isError ? (
        <Banner
          tone="err"
          message={view.error.message}
          action="Réessayer"
          onAction={() => void view.refetch()}
        />
      ) : null}
      {view.data ? <FillTonight venueId={venueId} view={view.data} /> : <SkeletonCard />}
    </VenueScreen>
  )
}

function FillTonight({ venueId, view }: { venueId: string; view: FillTonightView }) {
  return (
    <>
      {view.tonight ? (
        <CampaignPanel title="L’alerte de ce soir est partie" campaign={view.tonight} />
      ) : (
        <FillForm venueId={venueId} view={view} />
      )}
      {view.history.length ? (
        <Panel title="Alertes précédentes">
          <ListCard>
            {view.history.map((c, i) => (
              <ListRow
                key={c.id}
                inset={16}
                title={`${shortDay(`${c.date}T12:00:00Z`)} · ${formatTime(c.startsAt)}`}
                subtitle={`${plural(c.recipients, 'prévenu')} · ${plural(c.registered, 'inscrit')} · ${plural(c.checkedIn, 'venu')} · ${c.message}`}
                onPress={() => openEvent(c.eventId)}
                last={i === view.history.length - 1}
              />
            ))}
          </ListCard>
        </Panel>
      ) : null}
    </>
  )
}

function CampaignPanel({ title, campaign }: { title: string; campaign: FillTonightCampaign }) {
  return (
    <Panel
      title={title}
      right={
        <Button
          small
          kind="ghost"
          label="Voir la soirée"
          onPress={() => openEvent(campaign.eventId)}
        />
      }
    >
      <View style={{ gap: 12 }}>
        <Typography variant="body">
          {`${formatTime(campaign.startsAt)}${campaign.endsAt ? ` – ${formatTime(campaign.endsAt)}` : ''} · ${campaign.places} places${campaign.games.length ? ` · ${campaign.games.map((g) => g.name).join(', ')}` : ''}`}
        </Typography>
        <Typography variant="small">{`« ${campaign.message} »${campaign.perk ? ` · Avantage : ${campaign.perk}` : ''}`}</Typography>
        <StatStrip
          items={[
            { label: 'Joueurs prévenus', value: campaign.recipients },
            { label: 'Inscrits', value: campaign.registered, color: colors.venue },
            { label: 'Venus', value: campaign.checkedIn, color: colors.rating },
          ]}
        />
        <Typography variant="small">
          Les inscrits apparaissent dans « Ce soir », avec les joueurs attendus.
        </Typography>
      </View>
    </Panel>
  )
}

function FillForm({ venueId, view }: { venueId: string; view: FillTonightView }) {
  const wide = useWindowDimensions().width >= WIDE
  const nowMinute = localDateTime(new Date()).minute
  const starts = useMemo(() => startChoices(nowMinute), [nowMinute])
  const [gameIds, setGameIds] = useState<string[]>([])
  const [start, setStart] = useState<number | null>(starts[0] ?? null)
  const [length, setLength] = useState<number | null>(180)
  const [places, setPlaces] = useState(8)
  const [message, setMessage] = useState('Il reste des places ce soir, viens jouer !')
  const [withPerk, setWithPerk] = useState(view.defaultPerk !== null)
  const [perk, setPerk] = useState(view.defaultPerk ?? '')
  const [confirm, setConfirm] = useState(false)
  const send = useSendFillTonight(venueId)

  const input: FillTonightInput | null =
    start === null || message.trim().length < 3
      ? null
      : {
          gameIds,
          startTime: hhmm(start),
          endTime: length === null ? null : hhmm(start + length),
          places,
          message: message.trim(),
          perk: withPerk && perk.trim() ? perk.trim() : null,
        }
  const preview = useFillTonightPreview(venueId, input)
  const reach = preview.data
  const toggleGame = (id: string) =>
    setGameIds((ids) => (ids.includes(id) ? ids.filter((g) => g !== id) : [...ids, id]))
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 6 } as const

  if (!starts.length)
    return (
      <Banner
        tone="info"
        message="Trop tard pour ce soir : l’alerte doit partir au moins une heure avant le début. Reviens demain !"
      />
    )

  return (
    <Panel title="Nouvelle alerte">
      <View style={{ gap: 16 }}>
        {send.error ? <Banner tone="err" message={send.error.message} /> : null}
        <View style={{ gap: 8 }}>
          <Typography variant="label">Jeux</Typography>
          <View style={row}>
            <Chip
              label="Tous les joueurs"
              active={!gameIds.length}
              onPress={() => setGameIds([])}
            />
            {view.games.map((g) => (
              <Chip
                key={g.id}
                label={g.name}
                active={gameIds.includes(g.id)}
                color={colors.venue}
                onPress={() => toggleGame(g.id)}
              />
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Typography variant="label">Début</Typography>
          <View style={row}>
            {starts.map((m) => (
              <Chip
                key={m}
                label={formatMinuteOfDay(m)}
                active={start === m}
                onPress={() => setStart(m)}
              />
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Typography variant="label">Durée</Typography>
          <View style={row}>
            {LENGTHS.map((l) => (
              <Chip
                key={l.label}
                label={l.label}
                active={length === l.minutes}
                onPress={() => setLength(l.minutes)}
              />
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Typography variant="label">Places</Typography>
          <View style={row}>
            {PLACES.map((p) => (
              <Chip key={p} label={String(p)} active={places === p} onPress={() => setPlaces(p)} />
            ))}
          </View>
        </View>
        <TextField
          label="Message"
          value={message}
          onChangeText={setMessage}
          maxLength={FILL_TONIGHT_MESSAGE_MAX}
          help={`${message.length} / ${FILL_TONIGHT_MESSAGE_MAX} · affiché dans la notification`}
        />
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Toggle label="Offrir un avantage ce soir" value={withPerk} onChange={setWithPerk} />
            <Typography variant="body">Offrir un avantage ce soir</Typography>
          </View>
          {withPerk ? (
            <TextField
              value={perk}
              onChangeText={setPerk}
              placeholder="Ex. droit de jeu offert, -10 % sur les boosters"
            />
          ) : null}
        </View>
        <View
          style={{
            flexDirection: wide ? 'row' : 'column',
            alignItems: wide ? 'center' : 'stretch',
            gap: 12,
          }}
        >
          <Button
            kind="venue"
            icon={Megaphone}
            label={
              reach ? `Prévenir ${reach.total} joueur${reach.total > 1 ? 's' : ''}` : 'Prévenir'
            }
            disabled={!input || !reach?.total || send.isPending}
            onPress={() => setConfirm(true)}
          />
          <Typography variant="small">
            {reach
              ? `${reach.followers} abonné${reach.followers > 1 ? 's' : ''} et ${reach.nearby} joueur${reach.nearby > 1 ? 's' : ''} proche${reach.nearby > 1 ? 's' : ''} compatible${reach.nearby > 1 ? 's' : ''} · ${view.followers} abonné${view.followers > 1 ? 's' : ''} au total`
              : 'Calcul des joueurs touchés…'}
          </Typography>
        </View>
      </View>
      <ConfirmDialog
        visible={confirm}
        title={`Prévenir ${reach?.total ?? 0} joueurs ?`}
        message="La soirée est publiée dans l’app et la notification part tout de suite. Une seule alerte par soir."
        confirmLabel="Envoyer"
        cancelLabel="Annuler"
        destructive={false}
        sheet={!wide}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (input) send.mutate(input, { onSettled: () => setConfirm(false) })
        }}
      />
    </Panel>
  )
}
