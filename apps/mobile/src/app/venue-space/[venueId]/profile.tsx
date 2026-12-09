import {
  Banner,
  Button,
  border,
  Chip,
  colors,
  Note,
  Panel,
  radius,
  SkeletonCard,
  StatusPill,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  centsToEuros,
  eurosToCents,
  type Game,
  VENUE_PHOTOS_MAX,
  type VenueManage,
  venueInfoUpdateSchema,
} from '@lucko/shared'
import { useLocalSearchParams } from 'expo-router'
import { ExternalLink, ImagePlus } from 'lucide-react-native'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { VenueScreen } from '@/components/venue/VenueScreen'
import { useAppForm } from '@/hooks/formConfig'
import { pickVenuePhoto } from '@/lib/avatar'
import { openFeedback, openVenue } from '@/lib/navigation'
import { useGamesQuery } from '@/queries/useGames'
import { useVenueManageMutations, useVenueManageQuery } from '@/queries/useVenueManage'

/**
 * Fiche du lieu tenue par son gérant (LKO-175, 177, 178) : infos pratiques, photos et jeux sur place.
 * Ce qui change ici se voit aussitôt sur la fiche publique. Nom, adresse et type : l'équipe Lucko.
 */
export default function VenueProfileScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>()
  const venue = useVenueManageQuery(venueId)

  return (
    <VenueScreen venueId={venueId} section="profile">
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
          <View style={{ gap: 6 }}>
            <Typography variant="h1">Fiche du lieu</Typography>
            <Typography variant="small">
              {venue.data.name} · {venue.data.address}, {venue.data.city}
            </Typography>
            <View style={{ alignSelf: 'flex-start' }}>
              <TextLink
                icon={ExternalLink}
                label="Voir la fiche comme les joueurs"
                onPress={() => openVenue(venue.data.slug)}
              />
            </View>
          </View>
          <InfoForm venueId={venueId} venue={venue.data} />
          <Photos venueId={venueId} venue={venue.data} />
          <Games venueId={venueId} venue={venue.data} />
          <Note>
            Le nom, l’adresse ou le type du lieu sont faux ?{' '}
            <TextLink label="Écris-nous" onPress={() => openFeedback('Fiche du lieu')} /> : l’équipe
            Lucko les corrige.
          </Note>
        </>
      )}
    </VenueScreen>
  )
}

const INFO_FIELDS = [
  'description',
  'phone',
  'website',
  'playFee',
  'minSpend',
  'transitInfo',
  'tcgNote',
  'boardGameNote',
  'boardGameCount',
] as const

/** Infos pratiques (LKO-175) : tarifs saisis en euros, envoyés en centimes ; vide = retiré de la fiche. */
function InfoForm({ venueId, venue }: { venueId: string; venue: VenueManage }) {
  const { update } = useVenueManageMutations(venueId)
  const [saved, setSaved] = useState(false)
  const form = useAppForm({
    defaultValues: {
      description: venue.description ?? '',
      phone: venue.phone ?? '',
      website: venue.website ?? '',
      playFee: centsToEuros(venue.playFeeCents),
      minSpend: centsToEuros(venue.minSpendCents),
      transitInfo: venue.transitInfo ?? '',
      tcgNote: venue.tcgNote ?? '',
      boardGameNote: venue.boardGameNote ?? '',
      boardGameCount: venue.boardGameCount === null ? '' : String(venue.boardGameCount),
    },
    onSubmit: async ({ value, formApi }) => {
      setSaved(false)
      const count = value.boardGameCount.trim()
      const parsed = venueInfoUpdateSchema.safeParse({
        description: value.description,
        phone: value.phone,
        website: value.website.trim(),
        playFeeCents: eurosToCents(value.playFee),
        minSpendCents: eurosToCents(value.minSpend),
        transitInfo: value.transitInfo,
        tcgNote: value.tcgNote,
        boardGameNote: value.boardGameNote,
        boardGameCount: count ? Number(count) : null,
      })
      if (!parsed.success) {
        const fields: Record<string, string> = {}
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0]).replace(/Cents$/, '')
          const message =
            issue.code === 'invalid_type' ? 'Montant ou nombre invalide' : issue.message
          if (INFO_FIELDS.includes(key as never)) fields[key] ??= message
        }
        formApi.setErrorMap({ onSubmit: { fields } })
        return
      }
      try {
        await update.mutateAsync(parsed.data)
        setSaved(true)
      } catch (error) {
        formApi.setErrorMap({
          onSubmit: { form: error instanceof Error ? error.message : 'Réessaie.', fields: {} },
        })
      }
    },
  })
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } as const
  const cell = { flexBasis: 220, flexGrow: 1 } as const

  return (
    <Panel title="Infos pratiques">
      <View style={{ gap: 14 }}>
        <form.AppField name="description">
          {(field) => (
            <field.Text
              label="Présentation"
              placeholder="L’ambiance, les soirées phares, ce qui rend le lieu unique"
              multiline
              maxLength={1000}
            />
          )}
        </form.AppField>
        <View style={row}>
          <View style={cell}>
            <form.AppField name="phone">
              {(field) => (
                <field.Text
                  label="Téléphone"
                  placeholder="05 56 00 00 00"
                  keyboardType="phone-pad"
                />
              )}
            </form.AppField>
          </View>
          <View style={cell}>
            <form.AppField name="website">
              {(field) => (
                <field.Text
                  label="Site ou réseau social"
                  placeholder="https://…"
                  autoCapitalize="none"
                  keyboardType="url"
                />
              )}
            </form.AppField>
          </View>
        </View>
        <View style={row}>
          <View style={cell}>
            <form.AppField name="playFee">
              {(field) => (
                <field.Text
                  label="Droit de jeu (€ par personne)"
                  placeholder="Vide si gratuit"
                  keyboardType="decimal-pad"
                />
              )}
            </form.AppField>
          </View>
          <View style={cell}>
            <form.AppField name="minSpend">
              {(field) => (
                <field.Text
                  label="Consommation minimum (€)"
                  placeholder="Vide si aucune"
                  keyboardType="decimal-pad"
                />
              )}
            </form.AppField>
          </View>
        </View>
        <form.AppField name="transitInfo">
          {(field) => (
            <field.Text
              label="Accès"
              placeholder="Tram A · Porte de Bourgogne, 4 min à pied"
              maxLength={200}
            />
          )}
        </form.AppField>
        <form.AppField name="tcgNote">
          {(field) => (
            <field.Text
              label="Côté TCG"
              placeholder="Salle de 12 tables, tapis au comptoir"
              maxLength={300}
            />
          )}
        </form.AppField>
        <View style={row}>
          <View style={[cell, { flexGrow: 3 }]}>
            <form.AppField name="boardGameNote">
              {(field) => (
                <field.Text
                  label="Ludothèque"
                  placeholder="Jeux expliqués par l’équipe, nouveautés chaque mois"
                  maxLength={300}
                />
              )}
            </form.AppField>
          </View>
          <View style={[cell, { flexBasis: 140 }]}>
            <form.AppField name="boardGameCount">
              {(field) => (
                <field.Text label="Nombre de jeux" placeholder="300" keyboardType="number-pad" />
              )}
            </form.AppField>
          </View>
        </View>
        {saved ? (
          <Banner tone="ok" message="Fiche enregistrée." onClose={() => setSaved(false)} />
        ) : null}
        <form.AppForm>
          <form.FormError />
          <View style={{ alignSelf: 'flex-start' }}>
            <form.SubmitButton kind="venue" label="Enregistrer" />
          </View>
        </form.AppForm>
      </View>
    </Panel>
  )
}

/** Photos (LKO-177) : 10 au plus, la première sert de couverture sur la fiche et dans l'exploration. */
function Photos({ venueId, venue }: { venueId: string; venue: VenueManage }) {
  const { addPhoto, removePhoto, orderPhotos } = useVenueManageMutations(venueId)
  const busy = addPhoto.isPending || removePhoto.isPending || orderPhotos.isPending
  const error = addPhoto.error ?? removePhoto.error ?? orderPhotos.error
  const full = venue.photos.length >= VENUE_PHOTOS_MAX
  const add = async () => {
    const file = await pickVenuePhoto()
    if (file) addPhoto.mutate(file)
  }
  const toFront = (id: string) =>
    orderPhotos.mutate([id, ...venue.photos.map((p) => p.id).filter((p) => p !== id)])

  return (
    <Panel title={`Photos · ${venue.photos.length} / ${VENUE_PHOTOS_MAX}`}>
      <View style={{ gap: 14 }}>
        <Typography variant="small">
          La première photo sert de couverture. Montre la salle un soir de jeu, la vitrine, les
          tables.
        </Typography>
        {error ? (
          <Banner
            tone="err"
            message={error.message}
            onClose={() => {
              addPhoto.reset()
              removePhoto.reset()
              orderPhotos.reset()
            }}
          />
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {venue.photos.map((photo, i) => (
            <View key={photo.id} style={{ width: 200, gap: 8 }}>
              <Image
                source={{ uri: photo.url }}
                accessibilityLabel={photo.caption ?? `Photo ${i + 1}`}
                style={{
                  width: 200,
                  height: 130,
                  borderRadius: radius.card,
                  borderWidth: border.base,
                  borderColor: colors.ink,
                  backgroundColor: colors.skeleton,
                }}
              />
              <View
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
              >
                {i === 0 ? (
                  <StatusPill tone="ok" label="Couverture" />
                ) : (
                  <TextLink label="Mettre en premier" onPress={() => !busy && toFront(photo.id)} />
                )}
                <TextLink label="Retirer" onPress={() => !busy && removePhoto.mutate(photo.id)} />
                {photo.status === 'PENDING' ? (
                  <StatusPill tone="warn" label="En attente de validation" />
                ) : null}
              </View>
            </View>
          ))}
        </View>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button
            small
            kind="ghost"
            icon={ImagePlus}
            label={addPhoto.isPending ? 'Envoi…' : 'Ajouter une photo'}
            disabled={busy || full}
            onPress={() => void add()}
          />
        </View>
        {full ? <Note>10 photos au plus : retire-en une pour en ajouter une autre.</Note> : null}
      </View>
    </Panel>
  )
}

/** Jeux disponibles sur place (LKO-178) : ils font remonter le lieu quand un joueur cherche ce jeu. */
function Games({ venueId, venue }: { venueId: string; venue: VenueManage }) {
  const { setGames } = useVenueManageMutations(venueId)
  const games = useGamesQuery().data ?? []
  const [picked, setPicked] = useState<string[]>(venue.gameIds)
  const dirty =
    picked.length !== venue.gameIds.length || picked.some((id) => !venue.gameIds.includes(id))
  const toggle = (id: string) => {
    setGames.reset()
    setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  }
  const group = (kind: Game['kind'], title: string) => {
    const list = games.filter((g) => g.kind === kind)
    return list.length ? (
      <View style={{ gap: 8 }}>
        <Typography variant="label">{title}</Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              active={picked.includes(g.id)}
              color={colors.venue}
              onPress={() => toggle(g.id)}
            />
          ))}
        </View>
      </View>
    ) : null
  }

  return (
    <Panel title="Jeux sur place">
      <View style={{ gap: 14 }}>
        <Typography variant="small">
          Les jeux auxquels on peut jouer chez toi : le lieu ressort quand un joueur cherche l’un
          d’eux.
        </Typography>
        {group('TCG', 'Jeux de cartes à collectionner')}
        {group('BOARD_GAME', 'Jeux de société')}
        {setGames.isError ? <Banner tone="err" message={setGames.error.message} /> : null}
        {setGames.isSuccess && !dirty ? (
          <Banner tone="ok" message="Jeux enregistrés." onClose={() => setGames.reset()} />
        ) : null}
        <View style={{ alignSelf: 'flex-start' }}>
          <Button
            kind="venue"
            label={`Enregistrer · ${picked.length} jeu${picked.length > 1 ? 'x' : ''}`}
            disabled={!dirty || setGames.isPending}
            onPress={() => setGames.mutate(picked)}
          />
        </View>
      </View>
    </Panel>
  )
}
