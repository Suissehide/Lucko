import {
  Banner,
  ClosureRow,
  colors,
  EmptyState,
  Panel,
  SkeletonCard,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  addDays,
  closureCreateSchema,
  formatMinuteOfDay,
  localDateTime,
  rangesToText,
  textToRanges,
  type VenueManage,
} from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { CalendarOff } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { useAppForm } from '@/hooks/formConfig'
import { closureDate } from '@/lib/venue'
import { useVenueManageMutations, useVenueManageQuery } from '@/queries/useVenueManage'

const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const

/**
 * Horaires du lieu (LKO-176) : la semaine type, puis les fermetures exceptionnelles et les jours aux
 * horaires modifiés. Les joueurs voient « Ouvert » / « Fermé » d'après eux, sur la fiche et la carte.
 */
export default function VenueHoursScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const venue = useVenueManageQuery(venueId)

  return (
    <VenueScreen venueId={venueId} section="hours">
      <View style={{ gap: 6 }}>
        <Typography variant="h1">Horaires</Typography>
        {venue.data ? <Typography variant="small">{venue.data.name}</Typography> : null}
      </View>
      {venue.isError ? (
        <Banner
          tone="err"
          message={venue.error.message}
          action="Réessayer"
          onAction={() => void venue.refetch()}
        />
      ) : !venue.data ? (
        <SkeletonCard />
      ) : (
        <>
          <WeekForm venueId={venueId} venue={venue.data} />
          <Closures venueId={venueId} venue={venue.data} />
        </>
      )}
    </VenueScreen>
  )
}

/** Une ligne par jour : « 14:00-23:00 », plusieurs plages séparées par une virgule, vide = fermé. */
function WeekForm({ venueId, venue }: { venueId: string; venue: VenueManage }) {
  const { setHours } = useVenueManageMutations(venueId)
  const [saved, setSaved] = useState(false)
  const form = useAppForm({
    defaultValues: Object.fromEntries(
      WEEKDAYS.map((_, i) => [
        `d${i + 1}`,
        rangesToText(venue.openingHours.filter((h) => h.weekday === i + 1)),
      ]),
    ) as Record<`d${1 | 2 | 3 | 4 | 5 | 6 | 7}`, string>,
    onSubmit: async ({ value, formApi }) => {
      setSaved(false)
      const fields: Record<string, string> = {}
      const hours = WEEKDAYS.flatMap((_, i) => {
        const read = textToRanges(value[`d${i + 1}` as keyof typeof value])
        if ('error' in read) {
          fields[`d${i + 1}`] = read.error
          return []
        }
        return read.ranges.map((r) => ({ weekday: i + 1, ...r }))
      })
      if (Object.keys(fields).length) {
        formApi.setErrorMap({ onSubmit: { fields } })
        return
      }
      try {
        await setHours.mutateAsync({ hours })
        setSaved(true)
      } catch (error) {
        formApi.setErrorMap({
          onSubmit: { form: error instanceof Error ? error.message : 'Réessaie.', fields: {} },
        })
      }
    },
  })

  return (
    <Panel title="Semaine type">
      <View style={{ gap: 12 }}>
        <Typography variant="small">
          Écris les plages comme 14:00-23:00, séparées par une virgule s’il y en a plusieurs. Une
          fermeture après minuit (17:00-01:00) compte pour le jour d’ouverture. Vide : fermé.
        </Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {WEEKDAYS.map((day, i) => (
            <View key={day} style={{ flexBasis: 260, flexGrow: 1 }}>
              <form.AppField name={`d${i + 1}` as `d${1 | 2 | 3 | 4 | 5 | 6 | 7}`}>
                {(field) => <field.Text label={day} placeholder="Fermé" autoCapitalize="none" />}
              </form.AppField>
            </View>
          ))}
        </View>
        {saved ? (
          <Banner tone="ok" message="Horaires enregistrés." onClose={() => setSaved(false)} />
        ) : null}
        <form.AppForm>
          <form.FormError />
          <View style={{ alignSelf: 'flex-start' }}>
            <form.SubmitButton kind="venue" label="Enregistrer la semaine" />
          </View>
        </form.AppForm>
      </View>
    </Panel>
  )
}

const KIND_OPTIONS = [
  { key: 'CLOSED' as const, label: 'Fermé' },
  { key: 'SPECIAL_HOURS' as const, label: 'Horaires modifiés' },
]

/** Fermetures exceptionnelles à venir, et l'ajout d'une nouvelle (vacances, jour férié, inventaire). */
function Closures({ venueId, venue }: { venueId: string; venue: VenueManage }) {
  const { addClosure, removeClosure } = useVenueManageMutations(venueId)
  const today = localDateTime(new Date()).date
  const form = useAppForm({
    defaultValues: {
      label: '',
      startsOn: today,
      endsOn: '',
      kind: 'CLOSED' as 'CLOSED' | 'SPECIAL_HOURS',
      hours: '',
      note: '',
    },
    onSubmit: async ({ value, formApi }) => {
      const special = value.kind === 'SPECIAL_HOURS'
      const read = special ? textToRanges(value.hours) : { ranges: [] }
      if ('error' in read || (special && read.ranges.length !== 1)) {
        formApi.setErrorMap({
          onSubmit: { fields: { hours: 'Une plage, écrite comme 14:00-19:00' } },
        })
        return
      }
      const parsed = closureCreateSchema.safeParse({
        label: value.label,
        startsOn: value.startsOn.trim(),
        endsOn: value.endsOn.trim() || value.startsOn.trim(),
        kind: value.kind,
        note: value.note,
        opensAtMinute: read.ranges[0]?.opensAtMinute ?? null,
        closesAtMinute: read.ranges[0]?.closesAtMinute ?? null,
      })
      if (!parsed.success) {
        const fields: Record<string, string> = {}
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0])
          fields[key === 'opensAtMinute' ? 'hours' : key] ??= issue.message
        }
        formApi.setErrorMap({ onSubmit: { fields } })
        return
      }
      try {
        await addClosure.mutateAsync(parsed.data)
        formApi.reset()
      } catch (error) {
        formApi.setErrorMap({
          onSubmit: { form: error instanceof Error ? error.message : 'Réessaie.', fields: {} },
        })
      }
    },
  })
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } as const
  const cell = { flexBasis: 180, flexGrow: 1 } as const

  return (
    <Panel title="Fermetures exceptionnelles">
      <View style={{ gap: 14 }}>
        {venue.closures.length ? (
          <View style={{ gap: 12 }}>
            {venue.closures.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <ClosureRow
                    date={closureDate(c)}
                    label={
                      c.kind === 'SPECIAL_HOURS' &&
                      c.opensAtMinute !== null &&
                      c.closesAtMinute !== null
                        ? `${c.label} · ${formatMinuteOfDay(c.opensAtMinute)} – ${formatMinuteOfDay(c.closesAtMinute)}`
                        : c.label
                    }
                    note={c.note}
                    special={c.kind === 'SPECIAL_HOURS'}
                  />
                </View>
                <TextLink
                  label="Retirer"
                  onPress={() => !removeClosure.isPending && removeClosure.mutate(c.id)}
                />
              </View>
            ))}
          </View>
        ) : (
          <EmptyState
            dashed
            icon={<CalendarOff size={28} color={colors.ink} strokeWidth={2.5} />}
            title="Aucune fermeture prévue"
            text="Vacances, jour férié, soirée privée : préviens les joueurs avant qu’ils se déplacent."
          />
        )}
        {removeClosure.isError ? <Banner tone="err" message={removeClosure.error.message} /> : null}

        <Typography variant="label">Ajouter une fermeture</Typography>
        <form.AppField name="kind">
          {(field) => <field.Choice options={KIND_OPTIONS} />}
        </form.AppField>
        <form.AppField name="label">
          {(field) => <field.Text label="Motif" placeholder="Vacances de Noël" maxLength={80} />}
        </form.AppField>
        <View style={row}>
          <View style={cell}>
            <form.AppField name="startsOn">
              {(field) => <field.Text label="Du" placeholder="AAAA-MM-JJ" />}
            </form.AppField>
          </View>
          <View style={cell}>
            <form.AppField name="endsOn">
              {(field) => (
                <field.Text
                  label="Au (inclus)"
                  placeholder={addDays(today, 1)}
                  help="Vide : un seul jour"
                />
              )}
            </form.AppField>
          </View>
          <form.Subscribe selector={(s) => s.values.kind}>
            {(kind) =>
              kind === 'SPECIAL_HOURS' ? (
                <View style={cell}>
                  <form.AppField name="hours">
                    {(field) => (
                      <field.Text label="Horaires ces jours-là" placeholder="14:00-19:00" />
                    )}
                  </form.AppField>
                </View>
              ) : null
            }
          </form.Subscribe>
        </View>
        <form.AppField name="note">
          {(field) => (
            <field.Text
              label="Précision (facultatif)"
              placeholder="Réouverture le 2 janvier à 14 h"
              maxLength={200}
            />
          )}
        </form.AppField>
        <form.AppForm>
          <form.FormError />
          <View style={{ alignSelf: 'flex-start' }}>
            <form.SubmitButton kind="venue" label="Ajouter la fermeture" />
          </View>
        </form.AppForm>
      </View>
    </Panel>
  )
}
