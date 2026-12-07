import { Banner, Button, SkeletonCard, Typography } from '@lucko/design-system'
import { formatLongDay, type VenueClaim, venueClaimCreateSchema } from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { DetailScreen } from '@/components/DetailScreen'
import { useAppForm } from '@/hooks/formConfig'
import { openManageVenue } from '@/lib/navigation'
import { useMeQuery } from '@/queries/useMe'
import { useClaimVenueMutation, useMyVenueClaimQuery } from '@/queries/useVenueStaff'

/**
 * « C'est mon lieu » (LKO-172) : le gérant d'un bar à jeux ou d'une boutique demande à gérer la fiche.
 * L'équipe Lucko vérifie (appel, réseaux du lieu) puis accepte ou refuse (LKO-173) ; réponse par e-mail.
 */
export default function ClaimVenueScreen() {
  const { venueId, name } = useLocalSearchParams<{ venueId: string; name?: string }>()
  const me = useMeQuery({ required: true })
  const member = me?.venues.find((v) => v.id === venueId)
  const mine = useMyVenueClaimQuery(venueId, !!me && !member)
  const claim = mine.data?.claim ?? null

  return (
    <DetailScreen title="C’est mon lieu">
      <Typography variant="h1">C’est mon lieu</Typography>
      {name ? <Typography variant="small">{name}</Typography> : null}
      {member ? (
        <>
          <Banner tone="ok" message="Tu fais partie de l’équipe de ce lieu." />
          {member.role === 'MANAGER' ? (
            <Button label="Ouvrir l’espace gérant" onPress={() => openManageVenue(venueId)} />
          ) : null}
        </>
      ) : mine.isError ? (
        <Banner tone="err" message={mine.error.message} />
      ) : !mine.data ? (
        <SkeletonCard />
      ) : claim?.status === 'PENDING' ? (
        <Pending claim={claim} />
      ) : (
        <>
          {claim?.status === 'REJECTED' ? (
            <Banner
              tone="err"
              message={`Ta demande du ${formatLongDay(claim.createdAt)} a été refusée : ${claim.reason}`}
            />
          ) : null}
          <ClaimForm venueId={venueId} />
        </>
      )}
    </DetailScreen>
  )
}

function Pending({ claim }: { claim: VenueClaim }) {
  return (
    <>
      <Banner
        tone="info"
        message={`Demande envoyée le ${formatLongDay(claim.createdAt)}. L’équipe Lucko la vérifie et te répond par e-mail.`}
      />
      <Typography variant="small">Ton message : {claim.message}</Typography>
    </>
  )
}

function ClaimForm({ venueId }: { venueId: string }) {
  const send = useClaimVenueMutation(venueId)
  const form = useAppForm({
    defaultValues: { message: '', phone: '' },
    onSubmit: async ({ value, formApi }) => {
      await send
        .mutateAsync(value)
        .catch((error: Error) =>
          formApi.setErrorMap({ onSubmit: { form: error.message, fields: {} } }),
        )
    },
  })

  return (
    <>
      <Typography>
        Tu tiens ce bar à jeux, cette boutique ou cette ludothèque ? Demande à gérer sa fiche : tu
        pourras publier tes soirées et tournois, et inviter ton équipe. Gratuit, partenaire ou non.
      </Typography>
      <form.AppField name="message" validators={{ onSubmit: venueClaimCreateSchema.shape.message }}>
        {(field) => (
          <field.Text
            label="Qui es-tu dans ce lieu ?"
            placeholder="Gérant depuis 2021, je m’occupe des soirées Commander du jeudi"
            help="L’équipe Lucko s’en sert pour vérifier ta demande."
            multiline
            maxLength={1000}
          />
        )}
      </form.AppField>
      <form.AppField
        name="phone"
        validators={{ onSubmit: venueClaimCreateSchema.shape.phone.unwrap() }}
      >
        {(field) => (
          <field.Text
            label="Téléphone (facultatif)"
            placeholder="05 56 00 00 00"
            help="Pour te rappeler si besoin ; jamais montré aux joueurs."
            keyboardType="phone-pad"
          />
        )}
      </form.AppField>
      <form.AppForm>
        <form.FormError />
        <form.SubmitButton label="Envoyer la demande" />
      </form.AppForm>
    </>
  )
}
