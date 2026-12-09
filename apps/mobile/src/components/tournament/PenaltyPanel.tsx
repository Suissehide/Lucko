import {
  Button,
  Chip,
  ConfirmDialog,
  colors,
  ListCard,
  ListRow,
  Panel,
  TextField,
  Typography,
} from '@lucko/design-system'
import {
  PENALTY_KINDS,
  PENALTY_LABELS,
  type PenaltyKind,
  type TournamentOrga,
  type TournamentPenaltyInput,
} from '@lucko/shared'
import { useState } from 'react'
import { View } from 'react-native'

const CONSEQUENCE: Record<PenaltyKind, string> = {
  WARNING: 'Noté dans l’historique du joueur, sans effet sur le score.',
  GAME_LOSS: 'Corrige ensuite le score de sa table (une manche perdue).',
  MATCH_LOSS: 'Sa table de la ronde en cours est perdue 0-2.',
  DISQUALIFICATION: 'Il n’est plus apparié ; ses résultats restent au classement.',
}

/** Pénalités du tournoi (LKO-67) : historique et formulaire de l'orga. Le joueur voit les siennes. */
export function PenaltyPanel({
  data,
  sheet,
  busy,
  onGive,
}: {
  data: TournamentOrga
  sheet: boolean
  busy: boolean
  onGive: (input: TournamentPenaltyInput, done: () => void) => void
}) {
  const [open, setOpen] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [kind, setKind] = useState<PenaltyKind>('WARNING')
  const [reason, setReason] = useState('')
  const players = data.players.filter((p) => p.status === 'REGISTERED' && p.checkedIn)
  const reset = () => {
    setOpen(false)
    setUserId(null)
    setKind('WARNING')
    setReason('')
  }

  return (
    <Panel
      title={`Pénalités · ${data.penalties.length}`}
      right={
        data.status === 'FINISHED' ? undefined : (
          <Button small kind="ghost" label="Donner une pénalité" onPress={() => setOpen(true)} />
        )
      }
    >
      {data.penalties.length ? (
        <ListCard>
          {data.penalties.map((p, i) => (
            <ListRow
              key={p.id}
              inset={14}
              title={`${p.pseudo} · ${PENALTY_LABELS[p.kind]}`}
              subtitle={`${p.round ? `Ronde ${p.round} · ` : ''}${p.reason}`}
              last={i === data.penalties.length - 1}
            />
          ))}
        </ListCard>
      ) : (
        <Typography variant="small">
          Aucune pénalité. Chaque joueur voit les siennes dans l’app.
        </Typography>
      )}
      <ConfirmDialog
        visible={open}
        title="Donner une pénalité"
        message={CONSEQUENCE[kind]}
        confirmLabel="Donner"
        cancelLabel="Annuler"
        destructive={kind === 'DISQUALIFICATION'}
        sheet={sheet}
        confirmDisabled={busy || !userId || reason.trim().length < 3}
        onCancel={reset}
        onConfirm={() => userId && onGive({ userId, kind, reason }, reset)}
      >
        <View style={{ gap: 12 }}>
          <Typography variant="label">Joueur</Typography>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {players.map((p) => (
              <Chip
                key={p.id}
                label={p.pseudo}
                active={userId === p.id}
                color={colors.room}
                onPress={() => setUserId(p.id)}
              />
            ))}
          </View>
          <Typography variant="label">Pénalité</Typography>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {PENALTY_KINDS.map((k) => (
              <Chip
                key={k}
                label={PENALTY_LABELS[k]}
                active={kind === k}
                color={colors.room}
                onPress={() => setKind(k)}
              />
            ))}
          </View>
          <TextField
            label="Motif"
            value={reason}
            onChangeText={setReason}
            placeholder="Ex. deck non conforme à la decklist"
          />
        </View>
      </ConfirmDialog>
    </Panel>
  )
}
