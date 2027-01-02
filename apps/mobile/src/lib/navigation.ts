import { type PlayerTab, SITE_URL } from '@lucko/design-system'
import { router } from 'expo-router'
import { Linking } from 'react-native'

const TAB_ROUTES: Record<
  PlayerTab | 'agenda',
  '/' | '/agenda' | '/my-games' | '/messages' | '/profile'
> = {
  explorer: '/',
  agenda: '/agenda',
  parties: '/my-games',
  messages: '/messages',
  profil: '/profile',
}

export const openHome = () => router.navigate('/')

/** Retour à l'écran précédent ; à l'accueil si la fiche a été ouverte directement (lien, web). */
export const goBack = () => (router.canGoBack() ? router.back() : openHome())

/** Tous les lieux autour du joueur (B2, KWT-75). */
export const openVenues = () => router.push('/venues')

/** Agenda de la ville : rooms et événements des prochains jours (LKO-62). */
export const openAgenda = () => router.push('/agenda')

/** Agenda limité aux rooms qui cherchent des joueurs (« Voir les rooms » de l'accueil, LKO-128). */
export const openAgendaRooms = () => router.push({ pathname: '/agenda', params: { type: 'ROOM' } })

/** « Je veux jouer à… » : jeux attendus, prévenu à l'ouverture d'une room (LKO-17). */
export const openPlayIntents = () => router.push('/agenda/play-intents')

/** Itinéraire vers un lieu dans l'appli de cartes (Google Maps, ou le navigateur). */
export const openDirections = ({ latitude, longitude }: { latitude: number; longitude: number }) =>
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`)

export const openVenue = (slug: string) =>
  router.push({ pathname: '/venues/[slug]', params: { slug } })

export const openEvent = (id: string) => router.push({ pathname: '/events/[id]', params: { id } })

/** Classement d'une ligue maison (LKO-70). */
export const openLeague = (id: string) => router.push({ pathname: '/leagues/[id]', params: { id } })

export const openRoom = (id: string) => router.push({ pathname: '/rooms/[id]', params: { id } })

export const openChat = (type: 'room' | 'event', id: string) =>
  router.push({ pathname: '/chat/[type]/[id]', params: { type, id } })

export const openSettings = () => router.push('/settings')

/** Espace gérant d'un lieu : ses événements (LKO-61). */
export const openManageVenue = (venueId: string) =>
  router.push({ pathname: '/manage/[venueId]', params: { venueId } })

/** Équipe du lieu, pour son gérant (LKO-169). */
export const openVenueStaff = (venueId: string) =>
  router.push({ pathname: '/staff/[venueId]', params: { venueId } })

/** Lieu absent de Lucko : `name`, ce que le joueur cherchait, pré-remplit le formulaire. */
export const openProposeVenue = (name = '') =>
  router.push({ pathname: '/venues/propose', params: name ? { name } : {} })

/** « C'est mon lieu » : demander à gérer la fiche d'un lieu (LKO-172). */
export const openClaimVenue = (venueId: string) =>
  router.push({ pathname: '/claim/[venueId]', params: { venueId } })

/** Mon QR Lucko, à montrer au comptoir d'un lieu partenaire (LKO-77). */
export const openQr = () => router.push('/qr')

/** Scan des QR Lucko par le staff d'un lieu partenaire (LKO-77). */
export const openScan = (venueId: string) =>
  router.push({ pathname: '/scan/[venueId]', params: { venueId } })

/** Pointage des présents d'une room, par l'hôte (LKO-78). */
export const openAttendance = (roomId: string) =>
  router.push({ pathname: '/attendance/[roomId]', params: { roomId } })

/** Pointage de la soirée par le staff du lieu (LKO-78). */
export const openVenueAttendance = (venueId: string) =>
  router.push({ pathname: '/presence/[venueId]', params: { venueId } })

/** Venues facturables du mois d'un lieu partenaire, pour le gérant (LKO-79). */
export const openVenuePerk = (venueId: string) =>
  router.push({ pathname: '/perk/[venueId]', params: { venueId } })

export const openVenueBilling = (venueId: string) =>
  router.push({ pathname: '/billing/[venueId]', params: { venueId } })

/** Résultat d'une room classée : saisir, confirmer ou contester (LKO-83). */
export const openResult = (roomId: string) =>
  router.push({ pathname: '/results/[roomId]', params: { roomId } })

/** Résultats contestés des rooms d'un lieu partenaire, que le staff tranche (LKO-83). */
export const openVenueDisputes = (venueId: string) =>
  router.push({ pathname: '/disputes/[venueId]', params: { venueId } })

/** Mon XP : niveau, derniers gains et paliers nommés (LKO-89). */
export const openXp = () => router.push('/xp')

/** Créer une room ; `venueSlug` présélectionne le lieu. */
export const openCreateRoom = (venueSlug?: string) =>
  router.push({ pathname: '/rooms/new', params: venueSlug ? { venue: venueSlug } : {} })

/** Page du site public : aide, pages légales. */
export const openSite = (path: string) => void Linking.openURL(SITE_URL + path)

/** Adresse d'un onglet, pour les liens de la barre du haut (web). */
export const tabHref = (tab: string): string | undefined =>
  TAB_ROUTES[tab as keyof typeof TAB_ROUTES]

export function openTab(tab: string) {
  const route = TAB_ROUTES[tab as keyof typeof TAB_ROUTES]
  if (route) router.navigate(route)
}

/** Envoyer un retour à l'équipe (LKO-166) ; `from` : écran d'origine, joint au retour pour le contexte. */
export const openFeedback = (from: string) =>
  router.push({ pathname: '/feedback', params: { from } })
