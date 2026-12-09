import {
  Banner,
  colors,
  EmptyState,
  PhotoReviewCard,
  SkeletonCard,
  Typography,
} from '@lucko/design-system'
import { formatAgo } from '@lucko/shared'
import { CircleCheck } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { ActionDialog } from '@/components/admin/ActionDialog'
import { AdminScreen } from '@/components/admin/AdminScreen'
import { openAdminUser, openAdminVenue } from '@/lib/admin'
import {
  useAdminAvatarsQuery,
  useAdminModerationMutations,
  useAdminVenuePhotosQuery,
} from '@/queries/useAdminModeration'

const rows = <T,>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, i * size + size),
  )

/** Grille de cartes, en colonnes de largeur égale (la dernière rangée garde ses cases vides). */
function Grid<T extends { id: string }>({
  items,
  columns,
  render,
}: {
  items: T[]
  columns: number
  render: (item: T) => ReactNode
}) {
  return (
    <View style={{ gap: 16 }}>
      {rows(items, columns).map((row) => (
        <View key={row[0]?.id} style={{ flexDirection: 'row', gap: 16 }}>
          {Array.from({ length: columns }, (_, i) => {
            const item = row[i]
            return (
              <View key={item?.id ?? `vide-${i}`} style={{ flex: 1 }}>
                {item ? render(item) : null}
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

type Rejecting =
  | { kind: 'avatar'; id: string }
  | { kind: 'venue'; venueId: string; photoId: string }

/** Photos que l'analyse automatique n'a pas su trancher : profils (LKO-107) et lieux. */
export default function AdminAvatarsScreen() {
  const width = useWindowDimensions().width
  const columns = width >= 1100 ? 3 : width >= 600 ? 2 : 1
  const avatars = useAdminAvatarsQuery()
  const venuePhotos = useAdminVenuePhotosQuery()
  const { approveAvatar, rejectAvatar, approveVenuePhoto, rejectVenuePhoto } =
    useAdminModerationMutations()
  const [rejecting, setRejecting] = useState<Rejecting | null>(null)
  const [reviewed, setReviewed] = useState(0)
  const done = () => setReviewed((n) => n + 1)
  const error = approveAvatar.error ?? approveVenuePhoto.error

  return (
    <AdminScreen
      section="avatars"
      note="Photos que l’analyse automatique n’a pas su trancher : invisibles des joueurs tant qu’elles ne sont pas approuvées."
    >
      {error ? <Banner tone="err" message={error.message} /> : null}

      <Typography variant="title">Photos de profil</Typography>
      {avatars.isError ? (
        <Banner
          tone="err"
          message="Impossible de charger les photos de profil."
          action="Réessayer"
          onAction={() => void avatars.refetch()}
        />
      ) : !avatars.data ? (
        <SkeletonCard />
      ) : avatars.data.length === 0 ? (
        <EmptyState
          dashed
          icon={<CircleCheck size={28} color={colors.ink} strokeWidth={2.5} />}
          title="Rien à valider"
          text="Toutes les photos de profil ont été traitées."
        />
      ) : (
        <Grid
          items={avatars.data}
          columns={columns}
          render={(user) => (
            <PhotoReviewCard
              uri={user.avatarUrl}
              name={user.pseudo ?? 'Sans pseudo'}
              age={formatAgo(user.submittedAt)}
              badge="Photo envoyée"
              busy={approveAvatar.isPending}
              onOpen={() => openAdminUser(user.id)}
              onApprove={() => approveAvatar.mutate(user.id, { onSuccess: done })}
              onReject={() => setRejecting({ kind: 'avatar', id: user.id })}
            />
          )}
        />
      )}

      <Typography variant="title">Photos de lieux</Typography>
      {venuePhotos.isError ? (
        <Banner
          tone="err"
          message="Impossible de charger les photos de lieux."
          action="Réessayer"
          onAction={() => void venuePhotos.refetch()}
        />
      ) : !venuePhotos.data ? (
        <SkeletonCard />
      ) : venuePhotos.data.length === 0 ? (
        <EmptyState
          dashed
          icon={<CircleCheck size={28} color={colors.ink} strokeWidth={2.5} />}
          title="Rien à valider"
          text="Toutes les photos envoyées par les lieux ont été traitées."
        />
      ) : (
        <Grid
          items={venuePhotos.data}
          columns={columns}
          render={(photo) => (
            <PhotoReviewCard
              uri={photo.url}
              name={photo.venue.name}
              age={formatAgo(photo.submittedAt)}
              badge="Photo du lieu"
              busy={approveVenuePhoto.isPending}
              onOpen={() => openAdminVenue(photo.venue.id)}
              onApprove={() =>
                approveVenuePhoto.mutate(
                  { venueId: photo.venue.id, photoId: photo.id },
                  { onSuccess: done },
                )
              }
              onReject={() =>
                setRejecting({ kind: 'venue', venueId: photo.venue.id, photoId: photo.id })
              }
            />
          )}
        />
      )}

      {reviewed > 0 ? (
        <Typography variant="small" weight={600} style={{ color: colors.venue }}>
          {reviewed} photo{reviewed > 1 ? 's traitées' : ' traitée'} pendant cette session.
        </Typography>
      ) : null}
      <ActionDialog
        key={rejecting ? JSON.stringify(rejecting) : 'closed'}
        visible={rejecting !== null}
        title="Refuser la photo ?"
        message={
          rejecting?.kind === 'venue'
            ? 'Elle est supprimée de la fiche du lieu.'
            : 'Elle est retirée du profil : le joueur garde son initiale.'
        }
        confirmLabel="Refuser"
        onCancel={() => setRejecting(null)}
        onConfirm={async ({ text }) => {
          if (!rejecting) return
          if (rejecting.kind === 'avatar')
            await rejectAvatar.mutateAsync({ id: rejecting.id, reason: text })
          else
            await rejectVenuePhoto.mutateAsync({
              venueId: rejecting.venueId,
              photoId: rejecting.photoId,
              reason: text,
            })
          setRejecting(null)
          done()
        }}
      />
    </AdminScreen>
  )
}
