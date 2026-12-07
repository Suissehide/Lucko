import {
  Avatar,
  Banner,
  Button,
  ConfirmDialog,
  colors,
  ListCard,
  ListRow,
  PageTitle,
  Panel,
  SkeletonCard,
  Typography,
} from '@lucko/design-system'
import {
  VENUE_STAFF_ROLE_LABELS,
  VENUE_STAFF_ROLE_RIGHTS,
  VENUE_STAFF_ROLES,
  type VenueStaffMember,
  type VenueStaffRole,
  venueStaffAddSchema,
} from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { UserPlus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { DetailScreen } from '@/components/DetailScreen'
import { useAppForm } from '@/hooks/formConfig'
import { goBack } from '@/lib/navigation'
import { useMeQuery } from '@/queries/useMe'
import { useVenueStaffMutations, useVenueStaffQuery } from '@/queries/useVenueStaff'

const ROLE_OPTIONS = VENUE_STAFF_ROLES.map((key) => ({ key, label: VENUE_STAFF_ROLE_LABELS[key] }))

/**
 * Équipe du lieu (LKO-169), pour son gérant : ajouter un joueur par son pseudo, changer son rôle,
 * le retirer. Droits de chaque rôle (LKO-170) rappelés sous le formulaire. Le lieu garde un gérant.
 */
export default function VenueStaffScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const me = useMeQuery({ required: true })
  const venue = me?.venues.find((v) => v.id === venueId)
  const staff = useVenueStaffQuery(venueId)
  const { setRole, remove, leave } = useVenueStaffMutations(venueId)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<VenueStaffMember | null>(null)

  if (me && venue?.role !== 'MANAGER') {
    return (
      <DetailScreen title="Équipe">
        <Banner tone="err" message="Réservé au gérant du lieu." />
      </DetailScreen>
    )
  }

  const error = setRole.error ?? remove.error ?? leave.error
  const resetErrors = () => {
    setRole.reset()
    remove.reset()
    leave.reset()
  }
  const isMe = (m: VenueStaffMember) => m.userId === me?.id
  const confirmRemove = () => {
    if (!removing) return
    const done = { onSettled: () => setRemoving(null) }
    if (isMe(removing)) leave.mutate(undefined, { ...done, onSuccess: goBack })
    else remove.mutate(removing.userId, done)
  }

  return (
    <DetailScreen title={venue?.name ?? 'Équipe'}>
      <PageTitle eyebrow="Espace gérant" title="Équipe" />

      {adding ? (
        <Panel title="Ajouter à l’équipe">
          <AddMember venueId={venueId} onDone={() => setAdding(false)} />
        </Panel>
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button icon={UserPlus} label="Ajouter un membre" onPress={() => setAdding(true)} />
        </View>
      )}

      {error ? <Banner tone="err" message={error.message} onClose={resetErrors} /> : null}

      {staff.isError ? (
        <Banner
          tone="err"
          message={staff.error.message}
          action="Réessayer"
          onAction={() => void staff.refetch()}
        />
      ) : !staff.data ? (
        <SkeletonCard />
      ) : (
        <ListCard>
          {staff.data.map((member, i) => {
            const other: VenueStaffRole = member.role === 'MANAGER' ? 'STAFF' : 'MANAGER'
            // Le lieu garde un gérant : le seul gérant ne peut ni passer staff ni partir (l'API refuse aussi)
            const sole =
              member.role === 'MANAGER' &&
              staff.data.filter((m) => m.role === 'MANAGER').length === 1
            return (
              <ListRow
                key={member.userId}
                inset={16}
                left={<Avatar name={member.pseudo ?? '?'} uri={member.avatarUrl} size={36} />}
                title={`${member.pseudo ?? 'Sans pseudo'}${isMe(member) ? ' (toi)' : ''}`}
                subtitle={
                  sole ? 'Gérant · seul gérant du lieu' : VENUE_STAFF_ROLE_LABELS[member.role]
                }
                last={i === staff.data.length - 1}
                right={
                  sole ? undefined : (
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        justifyContent: 'flex-end',
                        gap: 8,
                      }}
                    >
                      <Button
                        small
                        kind="ghost"
                        label={other === 'MANAGER' ? 'Passer gérant' : 'Passer staff'}
                        disabled={setRole.isPending}
                        onPress={() => {
                          resetErrors()
                          setRole.mutate({ userId: member.userId, role: other })
                        }}
                      />
                      <Button
                        small
                        kind="ghost"
                        label={isMe(member) ? 'Quitter' : 'Retirer'}
                        onPress={() => {
                          resetErrors()
                          setRemoving(member)
                        }}
                      />
                    </View>
                  )
                }
              />
            )
          })}
        </ListCard>
      )}

      <RoleRights />

      <ConfirmDialog
        visible={removing !== null}
        title={removing && isMe(removing) ? 'Quitter l’équipe ?' : 'Retirer de l’équipe ?'}
        message={
          removing && isMe(removing)
            ? 'Tu n’auras plus accès à l’espace de ce lieu.'
            : `${removing?.pseudo ?? 'Ce joueur'} n’aura plus accès à l’espace de ce lieu.`
        }
        confirmLabel={removing && isMe(removing) ? 'Quitter' : 'Retirer'}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </DetailScreen>
  )
}

function AddMember({ venueId, onDone }: { venueId: string; onDone: () => void }) {
  const { add } = useVenueStaffMutations(venueId)
  const form = useAppForm({
    defaultValues: { pseudo: '', role: 'STAFF' as VenueStaffRole },
    onSubmit: async ({ value, formApi }) => {
      await add
        .mutateAsync(value)
        .then(onDone, (e: Error) =>
          formApi.setErrorMap({ onSubmit: { fields: { pseudo: e.message } } }),
        )
    },
  })
  return (
    <>
      <form.AppField name="pseudo" validators={{ onSubmit: venueStaffAddSchema.shape.pseudo }}>
        {(field) => (
          <field.Text
            label="Pseudo Lucko"
            placeholder="maya"
            help="La personne doit déjà avoir un compte Lucko, et être majeure."
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      </form.AppField>
      <form.AppField name="role">
        {(field) => <field.Choice label="Rôle" options={ROLE_OPTIONS} />}
      </form.AppField>
      <form.AppForm>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <form.SubmitButton label="Ajouter" />
          <Button kind="ghost" label="Annuler" onPress={onDone} />
        </View>
      </form.AppForm>
    </>
  )
}

/** Ce que chaque rôle peut faire (LKO-170) : appliqué par l'API, rappelé ici. */
function RoleRights() {
  return (
    <View style={{ gap: 10 }}>
      {VENUE_STAFF_ROLES.map((role) => (
        <Typography key={role} variant="small">
          <Typography variant="small" weight={800} style={{ color: colors.ink }}>
            {`${VENUE_STAFF_ROLE_LABELS[role]} : `}
          </Typography>
          {VENUE_STAFF_ROLE_RIGHTS[role]}
        </Typography>
      ))}
    </View>
  )
}
