import type { AvatarStatus } from '@lucko/shared'

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024

/** Format réel lu dans les premiers octets (le type annoncé par le client ne compte pas) ; null sinon. */
export function imageType(file: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...file.subarray(from, to))
  if (file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff)
    return { mime: 'image/jpeg', ext: 'jpg' }
  if (file[0] === 0x89 && ascii(1, 4) === 'PNG') return { mime: 'image/png', ext: 'png' }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' }
  return null
}

/**
 * Scores (0 à 1) de la modération OpenAI utilisés ici. `violence` seule est ignorée : une boîte de jeu
 * ou une figurine armée suffirait. `hate` et `sexual/minors` ne couvrent pas les images (toujours 0).
 */
export type ImageScores = { sexual: number; 'violence/graphic': number }

// ponytail: seuil à régler avec les premiers refus à tort
const REJECT_AT = 0.8

/**
 * Refusée d'office si la photo est sûrement explicite ou sanglante ; publiée sinon, même dans le
 * doute ou sans analyse (`null`) : un admin peut la retirer après coup.
 */
export function avatarVerdict(scores: ImageScores | null): AvatarStatus {
  if (!scores) return 'APPROVED'
  return Math.max(scores.sexual, scores['violence/graphic']) >= REJECT_AT ? 'REJECTED' : 'APPROVED'
}
