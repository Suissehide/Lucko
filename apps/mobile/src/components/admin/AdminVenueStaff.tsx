import { Banner, Button, ConfirmDialog, colors, StripeRow, Typography } from '@lucko/design-system'
import {
  VENUE_STAFF_ROLE_LABELS,
  VENUE_STAFF_ROLES,
  type VenueStaffMember,
  type VenueStaffRole,
  venueStaffAddSchema,
} from '@lucko/shared'
import { UserPlus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { useAppForm } from '@/hooks/formConfig'
import { useAdminVenueStaffMutations, useAdminVenueStaffQuery } from '@/queries/useAdminVenueStaff'

const ROLE_OPTIONS = VENUE_STAFF_ROLES.map((key) => ({ key, label: VENUE_STAFF_ROLE_LABELS[key] }))

/**
 * Équipe du lieu dans le back-office (LKO-168) : rattacher un compte comme gérant ou staff, changer
 * son rôle, le détacher (même le dernier gérant : fiche abandonnée, compte usurpé).
 */
export function AdminVenueStaff({ venueId }: { venueId: string }) {
  const staff = useAdminVenueStaffQuery(venueId)
  const { set, remove } = useAdminVenueStaffMutations(venueId)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<VenueStaffMember | null>(null)
  const members = staff.data ?? []
  const error = set.error ?? remove.error

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Typography variant="label" style={{ color: colors.ink }}>
          Équipe du lieu · {members.length}
        </Typography>
        {adding ? null : (
          <Button
            small
            kind="ghost"
            icon={UserPlus}
            label="Rattacher un compte"
            onPress={() => setAdding(true)}
          />
        )}
      </View>
      {adding ? <AddForm venueId={venueId} onDone={() => setAdding(false)} /> : null}
      {error && !adding ? (
        <Banner
          tone="err"
          message={error.message}
          onClose={() => {
            set.reset()
            remove.reset()
          }}
        />
      ) : null}
      {staff.isError ? <Banner tone="err" message={staff.error.message} /> : null}
      {members.length ? (
        members.map((m) => {
          const other: VenueStaffRole = m.role === 'MANAGER' ? 'STAFF' : 'MANAGER'
          return (
            <StripeRow
              key={m.userId}
              stripe={m.role === 'MANAGER' ? colors.venue : colors.muted}
              title={m.pseudo ?? 'Sans pseudo'}
              subtitle={VENUE_STAFF_ROLE_LABELS[m.role]}
              actions={
                <>
                  <Button
                    small
                    kind="ghost"
                    label={other === 'MANAGER' ? 'Passer gérant' : 'Passer staff'}
                    disabled={set.isPending}
                    onPress={() => m.pseudo && set.mutate({ pseudo: m.pseudo, role: other })}
                  />
                  <Button small kind="danger" label="Détacher…" onPress={() => setRemoving(m)} />
                </>
              }
            />
          )
        })
      ) : staff.data ? (
        <Typography variant="small">
          Aucun compte rattaché : personne ne peut publier pour ce lieu.
        </Typography>
      ) : null}
      <ConfirmDialog
        visible={removing !== null}
        title={`Détacher ${removing?.pseudo ?? 'ce compte'} ?`}
        message="Le compte n’aura plus accès à l’espace de ce lieu. L’action est tracée dans le journal."
        confirmLabel="Détacher"
        onConfirm={() => {
          if (removing) remove.mutate(removing.userId, { onSettled: () => setRemoving(null) })
        }}
        onCancel={() => setRemoving(null)}
      />
    </>
  )
}

function AddForm({ venueId, onDone }: { venueId: string; onDone: () => void }) {
  const { set } = useAdminVenueStaffMutations(venueId)
  const form = useAppForm({
    defaultValues: { pseudo: '', role: 'MANAGER' as VenueStaffRole },
    onSubmit: async ({ value, formApi }) => {
      await set
        .mutateAsync(value)
        .then(onDone, (e: Error) =>
          formApi.setErrorMap({ onSubmit: { fields: { pseudo: e.message } } }),
        )
    },
  })
  return (
    <View style={{ gap: 12 }}>
      <form.AppField name="pseudo" validators={{ onSubmit: venueStaffAddSchema.shape.pseudo }}>
        {(field) => (
          <field.Text label="Pseudo du joueur" autoCapitalize="none" autoCorrect={false} />
        )}
      </form.AppField>
      <form.AppField name="role">
        {(field) => <field.Choice label="Rôle" options={ROLE_OPTIONS} />}
      </form.AppField>
      <form.AppForm>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <form.SubmitButton label="Rattacher" />
          <Button kind="ghost" label="Annuler" onPress={onDone} />
        </View>
      </form.AppForm>
    </View>
  )
}
