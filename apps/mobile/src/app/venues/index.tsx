import {
  Banner,
  Button,
  border,
  Carousel,
  Chip,
  colors,
  EmptyState,
  ListCard,
  PageTitle,
  ScreenHeader,
  SkeletonCard,
  space,
  TextField,
  TextLink,
  Typography,
  VenueRow,
} from '@lucko/design-system'
import { PARTNER_TIE_METERS, RADIUS_KM, VENUE_TYPE_LABELS } from '@lucko/shared'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { MapPinOff } from 'lucide-react-native'
import { useState } from 'react'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { MapFrame } from '@/components/explore/MapFrame'
import type { MapBounds, MapPin } from '@/components/explore/mapPins'
import { PlayerScreen } from '@/components/PlayerScreen'
import { useScrollToRow } from '@/hooks/useScrollToRow'
import { venueRowProps } from '@/lib/explore'
import { goBack, openProposeVenue, openVenue } from '@/lib/navigation'
import { useLocation } from '@/lib/useLocation'
import { venuesQueryOptions } from '@/queries/useExplore'
import { useMeQuery } from '@/queries/useMe'

const WIDE = 900

/** Filtres par type de lieu, les deux types de ludothèque ensemble comme dans la légende. */
const TYPE_FILTERS = [
  { label: VENUE_TYPE_LABELS.GAME_BAR, types: ['GAME_BAR'] },
  { label: VENUE_TYPE_LABELS.TCG_SHOP, types: ['TCG_SHOP'] },
  { label: VENUE_TYPE_LABELS.CAFE, types: ['CAFE'] },
  { label: 'Ludothèque · association', types: ['LUDOTHEQUE', 'ASSOCIATION'] },
] as const

/**
 * Tous les lieux autour du joueur (B2, KWT-75) : carte et liste dans l'ordre de l'API (tri honnête :
 * la distance d'abord, les partenaires devant seulement à distance égale), badge partenaire.
 * Téléphone : carte plein écran, filtres par-dessus, bascule Carte / Liste dans l'en-tête (LKO-189).
 * Desktop (maquette 21a) : liste à gauche, qui suit la zone affichée, carte sur tout le reste.
 */
export default function VenuesScreen() {
  const wide = useWindowDimensions().width >= WIDE
  const me = useMeQuery()
  const { place, ready } = useLocation()
  const radiusKm = me?.searchRadiusKm ?? RADIUS_KM.default
  const venues = useQuery({ ...venuesQueryOptions(place.lat, place.lng, radiusKm), enabled: ready })
  const [mode, setMode] = useState<'all' | 'open' | 'partners'>('all')
  const openOnly = mode === 'open'
  const [search, setSearch] = useState('')
  // Aucun type coché : tous les types
  const [types, setTypes] = useState<string[]>([])
  const toggleType = (group: readonly [string, ...string[]]) =>
    setTypes(
      types.includes(group[0]) ? types.filter((t) => !group.includes(t)) : [...types, ...group],
    )
  const [bounds, setBounds] = useState<MapBounds | null>(null)
  // `?venue=<slug>` (lien partagé, tests E2E) : le lieu est sélectionné dès le chargement
  const { venue: focus } = useLocalSearchParams<{ venue?: string }>()
  const [picked, setSelectedId] = useState<string | null | undefined>(undefined)
  const selectedId =
    picked === undefined ? (venues.data?.find((v) => v.slug === focus)?.id ?? null) : picked
  const [listView, setListView] = useState(false)
  const needle = search.trim().toLocaleLowerCase('fr')
  const keep = (p: MapPin) =>
    (mode !== 'partners' || p.isPartner) &&
    (!types.length || types.includes(p.type)) &&
    (!needle || p.name.toLocaleLowerCase('fr').includes(needle))
  const shown = (venues.data ?? []).filter((v) => (!openOnly || v.openNow) && keep(v))
  // Desktop : la liste suit la carte
  const inZone =
    wide && bounds
      ? shown.filter(
          (v) =>
            v.longitude >= bounds.west &&
            v.longitude <= bounds.east &&
            v.latitude >= bounds.south &&
            v.latitude <= bounds.north,
        )
      : shown
  const { scrollRef, rowProps } = useScrollToRow(selectedId)

  const typeChips = TYPE_FILTERS.map((f) => (
    <Chip
      key={f.label}
      label={f.label}
      active={types.includes(f.types[0])}
      onPress={() => toggleType(f.types)}
    />
  ))
  const modeChips = (
    <>
      <Chip
        tall
        label="Tous"
        active={mode === 'all' && !types.length}
        onPress={() => {
          setMode('all')
          setTypes([])
        }}
      />
      <Chip tall label="Ouverts maintenant" active={openOnly} onPress={() => setMode('open')} />
      {wide ? (
        <Chip
          tall
          label="Partenaires"
          active={mode === 'partners'}
          onPress={() => setMode('partners')}
        />
      ) : null}
    </>
  )
  const filters = wide ? (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>{modeChips}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{typeChips}</View>
    </View>
  ) : (
    <Carousel gap={8}>
      {modeChips}
      {typeChips}
    </Carousel>
  )
  const map = (
    <MapFrame
      height="fill"
      bubble={wide}
      center={place}
      venues={shown}
      openNow={openOnly}
      filter={keep}
      onBoundsChange={setBounds}
      selectedId={selectedId}
      onSelect={setSelectedId}
      overlay={wide ? undefined : filters}
    />
  )
  // Recherche par nom sans résultat : le lieu manque peut-être sur Lucko, le joueur peut le proposer
  const absent = (
    <EmptyState
      dashed
      icon={<MapPinOff size={28} color={colors.ink} />}
      title="Aucun lieu à ce nom ici"
      text={`« ${search.trim()} » n’est pas encore sur Lucko dans cette zone.`}
      action={
        <Button small label="Proposer ce lieu" onPress={() => openProposeVenue(search.trim())} />
      }
    />
  )
  const list = !venues.data ? (
    venues.isError ? (
      <Banner
        tone="err"
        message="Impossible de charger les lieux."
        action="Réessayer"
        onAction={() => void venues.refetch()}
      />
    ) : (
      <SkeletonCard />
    )
  ) : shown.length === 0 && needle ? (
    absent
  ) : shown.length === 0 ? (
    <EmptyState
      dashed
      icon={<MapPinOff size={28} color={colors.ink} />}
      title={openOnly ? 'Rien d’ouvert en ce moment' : 'Aucun lieu dans ton rayon'}
      text={
        openOnly
          ? 'Affiche tous les lieux pour voir leurs horaires.'
          : `Agrandis ton rayon de recherche (${radiusKm} km) dans ton profil.`
      }
    />
  ) : (
    // Jusqu'à 300 lieux : la liste défile dans son cadre, à hauteur de la carte sur grand écran
    <ListCard maxHeight={wide ? 430 : undefined} scrollRef={scrollRef}>
      {shown.map((v, i) => {
        const props = venueRowProps(v)
        return (
          <View key={v.id} {...rowProps(v.id)}>
            <VenueRow
              {...props}
              perk={wide ? props.perk : null}
              inset={wide ? 16 : 14}
              last={i === shown.length - 1}
              selected={v.id === selectedId}
              onPress={() => openVenue(v.slug)}
            />
          </View>
        )
      })}
    </ListCard>
  )
  const note = (
    <Typography variant="small">
      À {radiusKm} km autour de toi, classés par distance par tranches de {PARTNER_TIE_METERS} m :
      dans une même tranche, les lieux partenaires d’abord.
    </Typography>
  )

  if (!wide) {
    return (
      <PlayerScreen
        tab="explorer"
        wide={false}
        pushed
        scroll={listView}
        header={
          <ScreenHeader
            title="Lieux"
            onBack={goBack}
            right={
              <Button
                small
                kind="ghost"
                label={listView ? 'Carte' : 'Liste'}
                onPress={() => setListView(!listView)}
              />
            }
          />
        }
      >
        {listView ? (
          <>
            <TextField
              label="Rechercher un lieu"
              placeholder="Nom du lieu"
              value={search}
              onChangeText={setSearch}
            />
            {filters}
            {note}
            {list}
          </>
        ) : (
          // Bord à bord : la carte annule les marges du contenu de l'écran
          <View
            style={{ flex: 1, marginHorizontal: -space.screen, marginTop: -4, marginBottom: -16 }}
          >
            {map}
          </View>
        )}
      </PlayerScreen>
    )
  }

  const count = `${inZone.length} lieu${inZone.length > 1 ? 'x' : ''} dans cette zone`
  return (
    <PlayerScreen tab="explorer" wide pushed fullBleed>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View
          style={{
            width: 420,
            borderRightWidth: border.base,
            borderColor: colors.ink,
            backgroundColor: colors.cream,
          }}
        >
          <View
            style={{
              paddingHorizontal: 24,
              paddingTop: 20,
              paddingBottom: 14,
              gap: 14,
              borderBottomWidth: border.base,
              borderColor: colors.ink,
            }}
          >
            <PageTitle title="Où jouer" />
            <TextField
              label="Rechercher un lieu"
              placeholder="Nom du lieu"
              value={search}
              onChangeText={setSearch}
            />
            {filters}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Typography variant="small" weight={700}>
                {count}
              </Typography>
              <Typography variant="small">La liste suit la carte</Typography>
            </View>
          </View>
          <ScrollView ref={scrollRef}>
            {!venues.data ? (
              <View style={{ padding: 16 }}>{list}</View>
            ) : inZone.length === 0 ? (
              <View style={{ padding: 16 }}>
                {needle ? (
                  absent
                ) : (
                  <EmptyState
                    dashed
                    icon={<MapPinOff size={28} color={colors.ink} />}
                    title="Aucun lieu dans cette zone"
                    text="Déplace la carte ou change de filtre."
                    action={
                      <TextLink
                        muted
                        label="Un lieu manque ? Propose-le"
                        onPress={() => openProposeVenue()}
                      />
                    }
                  />
                )}
              </View>
            ) : (
              inZone.map((v, i) => (
                <View key={v.id} {...rowProps(v.id)}>
                  <VenueRow
                    {...venueRowProps(v)}
                    perk={null}
                    inset={24}
                    last={i === inZone.length - 1}
                    selected={v.id === selectedId}
                    onPress={() => setSelectedId(v.id)}
                  />
                </View>
              ))
            )}
          </ScrollView>
        </View>
        <View style={{ flex: 1 }}>{map}</View>
      </View>
    </PlayerScreen>
  )
}
