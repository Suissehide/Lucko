import {
  Banner,
  Button,
  border,
  colors,
  SkeletonCard,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  formatLongDay,
  type MyVenueClaim,
  type VenueClaim,
  venueClaimCreateSchema,
} from '@lucko/shared'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { DetailScreen } from '@/components/DetailScreen'
import { useAppForm } from '@/hooks/formConfig'
import { openManageVenue, openVenues } from '@/lib/navigation'
import { meQueryOptions, useMeQuery } from '@/queries/useMe'
import { useClaimVenueMutation, useMyVenueClaimQuery } from '@/queries/useVenueStaff'

/** Au-delà, une demande acceptée sans accès n'est plus un profil en retard : le joueur a quitté l'équipe. */
const SYNC_WINDOW_MS = 10 * 60_000

/**
 * « C'est mon lieu » (LKO-172) : le gérant d'un bar à jeux ou d'une boutique demande à gérer la fiche.
 * L'équipe Lucko vérifie (appel, réseaux du lieu) puis accepte ou refuse (LKO-173) ; réponse par e-mail.
 */
export default function ClaimVenueScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const me = useMeQuery({ required: true })
  const member = me?.venues.find((v) => v.id === venueId)
  const mine = useMyVenueClaimQuery(venueId, !!me && !member)
  const claim = mine.data?.claim ?? null
  // Acceptée à l'instant : le profil gardé 30 s en cache ne sait pas encore que le joueur est gérant.
  // On le relit jusqu'à ce qu'il le sache, plutôt que de réafficher le formulaire.
  const syncing =
    !member &&
    claim?.status === 'APPROVED' &&
    !!claim.decidedAt &&
    Date.now() - new Date(claim.decidedAt).getTime() < SYNC_WINDOW_MS
  useQuery({ ...meQueryOptions, enabled: syncing, staleTime: 0, refetchInterval: 3000 })

  return (
    <DetailScreen title="C’est mon lieu">
      <Typography variant="h1">C’est mon lieu</Typography>
      {mine.data ? (
        <VenueRecap venue={mine.data.venue} locked={!!claim && !syncing} />
      ) : member ? (
        <Typography variant="small">{member.name}</Typography>
      ) : null}
      {member ? (
        <>
          <Banner tone="ok" message="Tu fais partie de l’équipe de ce lieu." />
          {member.role === 'MANAGER' ? (
            <Button label="Ouvrir l’espace lieu" onPress={() => openManageVenue(venueId)} />
          ) : null}
        </>
      ) : mine.isError ? (
        <Banner tone="err" message={mine.error.message} />
      ) : !mine.data ? (
        <SkeletonCard />
      ) : claim?.status === 'PENDING' ? (
        <Pending claim={claim} />
      ) : syncing ? (
        <>
          <Banner
            tone="ok"
            message="Demande acceptée. On prépare ton espace lieu : il s’ouvre ici dans quelques secondes."
          />
          <SkeletonCard />
        </>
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

/** Le lieu revendiqué, relu par son identifiant : rien d'autre ne survit au passage par la connexion. */
function VenueRecap({ venue, locked }: { venue: MyVenueClaim['venue']; locked: boolean }) {
  return (
    <View
      style={{
        paddingVertical: 12,
        paddingHorizontal: 16,
        gap: 2,
        borderWidth: border.base,
        borderColor: colors.ink,
        borderRadius: 12,
        backgroundColor: colors.white,
      }}
    >
      <Typography variant="small">Tu revendiques</Typography>
      <Typography weight={700}>{venue.name}</Typography>
      <Typography variant="small">
        {venue.address}, {venue.city}
      </Typography>
      {locked ? null : (
        <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
          <TextLink muted label="Ce n’est pas le bon lieu ? Chercher" onPress={openVenues} />
        </View>
      )}
    </View>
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
