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

type Removing = { kind: 'avatar'; id: string } | { kind: 'venue'; venueId: string; photoId: string }

/** Photos publiées des profils (LKO-107) et des lieux : un admin peut les retirer après coup. */
export default function AdminAvatarsScreen() {
  const width = useWindowDimensions().width
  const columns = width >= 1100 ? 3 : width >= 600 ? 2 : 1
  const avatars = useAdminAvatarsQuery()
  const venuePhotos = useAdminVenuePhotosQuery()
  const { rejectAvatar, rejectVenuePhoto } = useAdminModerationMutations()
  const [removing, setRemoving] = useState<Removing | null>(null)

  return (
    <AdminScreen
      section="avatars"
      note="Photos publiées, visibles des joueurs. Retire celles qui ne respectent pas la charte."
    >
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
          title="Aucune photo"
          text="Aucun joueur n’a de photo de profil."
        />
      ) : (
        <Grid
          items={avatars.data}
          columns={columns}
          render={(user) => (
            <PhotoReviewCard
              uri={user.avatarUrl}
              name={user.pseudo ?? 'Sans pseudo'}
              onOpen={() => openAdminUser(user.id)}
              onRemove={() => setRemoving({ kind: 'avatar', id: user.id })}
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
          title="Aucune photo"
          text="Aucun lieu n’a de photo."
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
              onOpen={() => openAdminVenue(photo.venue.id)}
              onRemove={() =>
                setRemoving({ kind: 'venue', venueId: photo.venue.id, photoId: photo.id })
              }
            />
          )}
        />
      )}

      <ActionDialog
        key={removing ? JSON.stringify(removing) : 'closed'}
        visible={removing !== null}
        title="Retirer la photo ?"
        message={
          removing?.kind === 'venue'
            ? 'Elle est supprimée de la fiche du lieu.'
            : 'Elle est retirée du profil : le joueur garde son initiale.'
        }
        confirmLabel="Retirer"
        onCancel={() => setRemoving(null)}
        onConfirm={async ({ text }) => {
          if (!removing) return
          if (removing.kind === 'avatar')
            await rejectAvatar.mutateAsync({ id: removing.id, reason: text })
          else
            await rejectVenuePhoto.mutateAsync({
              venueId: removing.venueId,
              photoId: removing.photoId,
              reason: text,
            })
          setRemoving(null)
        }}
      />
    </AdminScreen>
  )
}
