import { localDateTime } from './opening'

// Liens à partager (LKO-98) et pages web publiques (LKO-64). Un lien court du site ouvre l'écran de
// l'app quand elle est installée (Universal Links / App Links), sinon la page publique équivalente.

/** Chemins courts du site, ouverts par l'app : room, événement, tournoi, lieu. */
export const SHARE_PATHS = { room: '/r/', event: '/e/', tournament: '/t/', venue: '/v/' } as const

export const shareLink = {
  room: (id: string) => `${SHARE_PATHS.room}${id}`,
  event: (id: string, tournament = false) =>
    `${tournament ? SHARE_PATHS.tournament : SHARE_PATHS.event}${id}`,
  venue: (slug: string) => `${SHARE_PATHS.venue}${slug}`,
}

/** « Soirée Commander ! » → « soiree-commander » (sans accents, minuscules, tirets). */
export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
}

/**
 * Slug stable d'un événement : titre, date locale et id (« soiree-commander-2026-12-11-cmx… »). Seul
 * l'id compte pour retrouver l'événement : un titre modifié redirige vers le nouveau slug.
 */
export const eventSlug = (event: { id: string; title: string; startsAt: Date | string }) =>
  [slugify(event.title), localDateTime(new Date(event.startsAt)).date, event.id]
    .filter(Boolean)
    .join('-')

/** Id en fin de slug, après la date ; un slug sans date est l'id lui-même (lien direct). */
export const idFromSlug = (slug: string) => /(?:^|-)\d{4}-\d{2}-\d{2}-(.+)$/.exec(slug)?.[1] ?? slug

/** Lien « Ajouter à Google Agenda » d'une soirée. */
export function googleCalendarUrl(entry: {
  title: string
  startsAt: Date
  endsAt: Date
  location: string | null
  details: string
}) {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')
  const params: Record<string, string> = {
    action: 'TEMPLATE',
    text: entry.title,
    dates: `${stamp(entry.startsAt)}/${stamp(entry.endsAt)}`,
    details: entry.details,
    ctz: 'Europe/Paris',
    ...(entry.location ? { location: entry.location } : {}),
  }
  const query = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')
  return `https://calendar.google.com/calendar/render?${query}`
}
