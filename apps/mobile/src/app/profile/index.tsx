import {
  AvailabilityGrid,
  Button,
  colors,
  IconButton,
  LevelCard,
  ListCard,
  ListRow,
  Panel,
  ProfileIdentity,
  RankCard,
  RankRow,
  Section,
  space,
  TextLink,
  Typography,
} from '@lucko/design-system'
import { xpLevel } from '@lucko/shared'
import { router } from 'expo-router'
import { Settings } from 'lucide-react-native'
import { useWindowDimensions, View } from 'react-native'
import { MeLoading } from '@/components/MeLoading'
import { PlayerScreen } from '@/components/PlayerScreen'
import {
  openFeedback,
  openManageVenue,
  openQr,
  openScan,
  openSettings,
  openVenueAttendance,
  openVenueBilling,
  openVenueDisputes,
  openVenuePerk,
  openVenueStaff,
  openXp,
} from '@/lib/navigation'
import { placeLine, rankProps, vibeLabels, visibleAvatar } from '@/lib/profile'
import { useMeQuery } from '@/queries/useMe'

const WIDE = 900

const openEdit = () => router.push('/profile/edit')
const openGames = () => router.push('/profile/games')

/** Profil du joueur (F1) : identité, niveau, LK par jeu, disponibilités. Les parties sont dans Mes parties. */
export default function ProfileScreen() {
  const wide = useWindowDimensions().width >= WIDE
  const me = useMeQuery({ required: true })

  const header = wide ? null : (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: space.screen,
        paddingTop: 6,
        paddingBottom: 10,
      }}
    >
      <Typography variant="h2">Profil</Typography>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton
          size={44}
          label="Réglages"
          onPress={openSettings}
          icon={<Settings size={20} color={colors.ink} strokeWidth={2.5} />}
        />
        <Button small kind="ghost" label="Modifier" onPress={openEdit} />
      </View>
    </View>
  )

  if (!me) {
    return (
      <PlayerScreen tab="profil" wide={wide} header={header}>
        <MeLoading double />
      </PlayerScreen>
    )
  }

  const pseudo = me.pseudo ?? ''
  const xp = xpLevel(me.xp)
  const identity = (
    <ProfileIdentity
      wide={wide}
      pseudo={pseudo}
      avatarUri={visibleAvatar(me)}
      place={placeLine(me, !wide)}
      vibes={vibeLabels(me)}
      xp={xp}
      onEdit={openEdit}
    />
  )

  const rankings = me.rankings.length ? (
    wide ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
        {me.rankings.map((r) => (
          <View key={`${r.game.slug}-${r.format}`} style={{ flexBasis: 240, flexGrow: 1 }}>
            <RankCard {...rankProps(r)} />
          </View>
        ))}
      </View>
    ) : (
      <ListCard>
        {me.rankings.map((r, i) => {
          const { shortNote, ...props } = rankProps(r)
          return (
            <RankRow
              key={`${r.game.slug}-${r.format}`}
              {...props}
              note={shortNote}
              last={i === me.rankings.length - 1}
            />
          )
        })}
      </ListCard>
    )
  ) : (
    <Typography variant="small">
      Pas encore de LK : ils apparaissent après tes premières parties classées en TCG.
    </Typography>
  )

  // Espace gérant (LKO-61) : publier les événements de son lieu, partenaire ou non ;
  // pointage du soir (LKO-78) pour tout le staff ; scan des QR Lucko (LKO-77) dans un lieu partenaire
  const venueRows = me.venues.flatMap((venue) => [
    ...(venue.role === 'MANAGER'
      ? [
          {
            key: `${venue.id}-manage`,
            title: venue.name,
            subtitle: 'Publier et gérer les événements',
            onPress: () => openManageVenue(venue.id),
          },
          // Équipe du lieu (LKO-169) : ajouter le staff, changer les rôles
          {
            key: `${venue.id}-staff`,
            title: venue.name,
            subtitle: 'Gérer l’équipe du lieu',
            onPress: () => openVenueStaff(venue.id),
          },
        ]
      : []),
    ...(venue.isPartner
      ? [
          {
            key: `${venue.id}-scan`,
            title: venue.name,
            subtitle: 'Scanner un QR Lucko',
            onPress: () => openScan(venue.id),
          },
        ]
      : []),
    // Avantage Lucko (LKO-92) et venues facturables du mois (LKO-79) : gérant d'un lieu partenaire
    ...(venue.isPartner && venue.role === 'MANAGER'
      ? [
          {
            key: `${venue.id}-perk`,
            title: venue.name,
            subtitle: 'Avantage Lucko offert aux joueurs',
            onPress: () => openVenuePerk(venue.id),
          },
          {
            key: `${venue.id}-billing`,
            title: venue.name,
            subtitle: 'Venues facturables du mois',
            onPress: () => openVenueBilling(venue.id),
          },
        ]
      : []),
    // Résultats contestés des rooms classées (LKO-83) : le lieu partenaire tranche
    ...(venue.isPartner
      ? [
          {
            key: `${venue.id}-disputes`,
            title: venue.name,
            subtitle: 'Résultats contestés à trancher',
            onPress: () => openVenueDisputes(venue.id),
          },
        ]
      : []),
    {
      key: `${venue.id}-attendance`,
      title: venue.name,
      subtitle: 'Pointer les présents du soir',
      onPress: () => openVenueAttendance(venue.id),
    },
  ])
  // Retour sur l'espace lieu (LKO-166), une fois pour tous ses lieux
  if (venueRows.length)
    venueRows.push({
      key: 'feedback',
      title: 'Un souci, une idée ?',
      subtitle: 'Envoyer un retour à l’équipe Lucko',
      onPress: () => openFeedback('Profil · espace lieu'),
    })
  const myVenues = venueRows.length ? (
    <Section title={me.venues.length > 1 ? 'Mes lieux' : 'Mon lieu'}>
      <ListCard>
        {venueRows.map(({ key, ...row }, i) => (
          <ListRow key={key} inset={16} {...row} last={i === venueRows.length - 1} />
        ))}
      </ListCard>
    </Section>
  ) : null

  const qr = (
    <ListCard>
      <ListRow
        inset={16}
        title="Mon QR Lucko"
        subtitle="À montrer au comptoir d’un lieu partenaire"
        onPress={openQr}
      />
      <ListRow
        inset={16}
        title="Mon XP et mes niveaux"
        subtitle={`Niveau ${xp.level} · ${xp.name}`}
        last
        onPress={openXp}
      />
    </ListCard>
  )

  if (!wide) {
    return (
      <PlayerScreen tab="profil" wide={false} header={header}>
        {identity}
        {qr}
        {myVenues}
        <Section title="Classements" link="Mes jeux" onLink={openGames}>
          {rankings}
        </Section>
      </PlayerScreen>
    )
  }

  return (
    <PlayerScreen tab="profil" wide>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 72 }}>
        <View style={{ flex: 1, minWidth: 0 }}>{identity}</View>
        <View style={{ width: 380 }}>
          <LevelCard {...xp} />
        </View>
      </View>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 16 }}>
          <Typography variant="h2">Classements par jeu</Typography>
          <Typography variant="small">LK calculés sur les parties classées</Typography>
          <TextLink label="Mes jeux" onPress={openGames} />
        </View>
        {rankings}
      </View>
      {qr}
      {myVenues}
      <Section title="Disponibilités" link="Modifier" onLink={openEdit}>
        <Panel>
          <AvailabilityGrid value={me.availability} />
        </Panel>
      </Section>
    </PlayerScreen>
  )
}
