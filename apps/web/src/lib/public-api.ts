import type { EventDetail, RoomDetail, VenueDetail } from '@lucko/shared'

// Lecture des données publiques de l'API pour les pages du site (LKO-64), sans compte : rien de ce
// qu'elle renvoie n'est propre à un joueur. Mise en cache 5 min (ISR) par page.

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://lucko.localhost:3009').replace(
  /\/$/,
  '',
)

/** App web (app.lucko.fr) : « Ouvrir dans l'app » quand l'app mobile n'est pas installée. */
export const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://app.lucko.fr').replace(/\/$/, '')

export const REVALIDATE_SECONDS = 300

/** null si introuvable (404) ; une autre erreur remonte (page d'erreur, nouvel essai au prochain rendu). */
async function get<T>(path: string, tags: string[]): Promise<T | null> {
  const res = await fetch(API_URL + path, { next: { revalidate: REVALIDATE_SECONDS, tags } })
  if (res.status === 404 || res.status === 400) return null
  if (!res.ok) throw new Error(`API ${res.status} sur ${path}`)
  return (await res.json()) as T
}

export const getEvent = (id: string) =>
  get<EventDetail>(`/events/${encodeURIComponent(id)}`, [`event:${id}`])
export const getVenue = (slug: string) =>
  get<VenueDetail>(`/venues/${encodeURIComponent(slug)}`, [`venue:${slug}`])
export const getRoom = (id: string) =>
  get<RoomDetail>(`/rooms/${encodeURIComponent(id)}`, [`room:${id}`])

export type SiteMap = {
  events: { id: string; title: string; startsAt: string; updatedAt: string }[]
  venues: { slug: string; updatedAt: string }[]
}
export const getSiteMap = () => get<SiteMap>('/site/sitemap', ['sitemap'])
