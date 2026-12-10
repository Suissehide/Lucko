import type { SidebarItem } from '@lucko/design-system'
import type { Me } from '@lucko/shared'
import { type Href, router } from 'expo-router'
import {
  CalendarDays,
  Clock,
  CreditCard,
  Flag,
  Gift,
  type LucideIcon,
  Megaphone,
  Moon,
  QrCode,
  Store,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react-native'

// Espace lieu (LKO-181) : l'espace d'un lieu, avec sa propre navigation, à part des écrans joueur.

export type VenueSection =
  | 'tonight'
  | 'fill'
  | 'events'
  | 'leagues'
  | 'presence'
  | 'scan'
  | 'disputes'
  | 'profile'
  | 'hours'
  | 'staff'
  | 'perk'
  | 'billing'

type MyVenue = Me['venues'][number]

type SectionDef = {
  label: string
  /** Description courte, sous le titre dans la liste du téléphone. */
  hint: string
  /** « Ce soir » : les actions de l'accueil, les autres groupes forment le menu (LKO-194). */
  group: 'Ce soir' | 'Programmation' | 'Mon lieu' | 'Gestion'
  icon: LucideIcon
  manager?: boolean
  partner?: boolean
  route: (venueId: string) => Href
}

export const VENUE_SECTIONS: Record<VenueSection, SectionDef> = {
  tonight: {
    label: 'Ce soir',
    hint: 'Événements, rooms et joueurs attendus',
    group: 'Ce soir',
    icon: Moon,
    route: (venueId) => ({ pathname: '/venue-space/[venueId]', params: { venueId } }),
  },
  presence: {
    label: 'Pointage',
    hint: 'Pointer les présents du soir',
    group: 'Ce soir',
    icon: UserCheck,
    route: (venueId) => ({ pathname: '/presence/[venueId]', params: { venueId } }),
  },
  scan: {
    label: 'Scanner un QR',
    hint: 'Compter le passage d’un joueur Lucko',
    group: 'Ce soir',
    icon: QrCode,
    partner: true,
    route: (venueId) => ({ pathname: '/scan/[venueId]', params: { venueId } }),
  },
  fill: {
    label: 'Remplir ce soir',
    hint: 'Prévenir tes abonnés et les joueurs proches',
    group: 'Ce soir',
    icon: Megaphone,
    manager: true,
    partner: true,
    route: (venueId) => ({ pathname: '/venue-space/[venueId]/fill', params: { venueId } }),
  },
  events: {
    label: 'Événements',
    hint: 'Publier et gérer les soirées et tournois',
    group: 'Programmation',
    icon: CalendarDays,
    manager: true,
    route: (venueId) => ({ pathname: '/manage/[venueId]', params: { venueId } }),
  },
  leagues: {
    label: 'Ligues',
    hint: 'Classement cumulé sur plusieurs tournois',
    group: 'Programmation',
    icon: Trophy,
    manager: true,
    route: (venueId) => ({ pathname: '/venue-space/[venueId]/leagues', params: { venueId } }),
  },
  disputes: {
    label: 'Contestations',
    hint: 'Résultats contestés à trancher',
    group: 'Programmation',
    icon: Flag,
    partner: true,
    route: (venueId) => ({ pathname: '/disputes/[venueId]', params: { venueId } }),
  },
  profile: {
    label: 'Fiche du lieu',
    hint: 'Infos pratiques, photos, jeux sur place',
    group: 'Mon lieu',
    icon: Store,
    manager: true,
    route: (venueId) => ({ pathname: '/venue-space/[venueId]/profile', params: { venueId } }),
  },
  hours: {
    label: 'Horaires',
    hint: 'Semaine type et fermetures exceptionnelles',
    group: 'Mon lieu',
    icon: Clock,
    manager: true,
    route: (venueId) => ({ pathname: '/venue-space/[venueId]/hours', params: { venueId } }),
  },
  perk: {
    label: 'Avantage Lucko',
    hint: 'Offert aux joueurs venus avec Lucko',
    group: 'Mon lieu',
    icon: Gift,
    manager: true,
    partner: true,
    route: (venueId) => ({ pathname: '/perk/[venueId]', params: { venueId } }),
  },
  staff: {
    label: 'Équipe',
    hint: 'Ajouter le staff, changer les rôles',
    group: 'Gestion',
    icon: Users,
    manager: true,
    route: (venueId) => ({ pathname: '/staff/[venueId]', params: { venueId } }),
  },
  billing: {
    label: 'Facturation',
    hint: 'Passages facturables du mois',
    group: 'Gestion',
    icon: CreditCard,
    manager: true,
    partner: true,
    route: (venueId) => ({ pathname: '/billing/[venueId]', params: { venueId } }),
  },
}

/** Sections ouvertes à ce membre : le staff pointe et scanne, le gérant fait tout (LKO-170). */
export const venueSections = (venue: MyVenue) =>
  (Object.keys(VENUE_SECTIONS) as VenueSection[]).filter((key) => {
    const s = VENUE_SECTIONS[key]
    return (!s.manager || venue.role === 'MANAGER') && (!s.partner || venue.isPartner)
  })

/** Barre latérale de l'espace lieu (web), groupée comme le menu du téléphone. */
export const venueSidebarItems = (venue: MyVenue): SidebarItem[] =>
  venueSections(venue).map((key, i, keys) => {
    const { label, group } = VENUE_SECTIONS[key]
    const previous = i > 0 ? VENUE_SECTIONS[keys[i - 1] as VenueSection].group : null
    return { key, label, group: group !== previous ? group : undefined }
  })

/** Passer d'une section à l'autre sans empiler les écrans. */
export const openVenueSection = (venueId: string, section: VenueSection) =>
  router.navigate(VENUE_SECTIONS[section].route(venueId))

/** Piloter un tournoi (LKO-65 à 69) : ouvert au gérant et au staff. */
export const openVenueTournament = (venueId: string, eventId: string) =>
  router.push({
    pathname: '/venue-space/[venueId]/tournament/[eventId]',
    params: { venueId, eventId },
  })

/** Entrer dans l'espace lieu, sur « Ce soir ». */
export const openVenueSpace = (venueId: string) =>
  router.push({ pathname: '/venue-space/[venueId]', params: { venueId } })
