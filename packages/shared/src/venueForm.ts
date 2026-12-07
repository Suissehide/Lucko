// Saisie de la fiche du lieu par son gérant (LKO-175, 176) : textes du formulaire ↔ valeurs de l'API.

const pad = (n: number) => String(n).padStart(2, '0')

/** Minutes depuis minuit → « 19:30 ». */
export const minuteToClock = (minute: number) =>
  `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`

/** « 19:30 », « 19h30 », « 19 h », « 9 » → minutes depuis minuit ; « 24:00 » = minuit ; null sinon. */
export function clockToMinute(text: string) {
  const match = /^(\d{1,2})\s*(?:[:hH]\s*(\d{2})?)?$/.exec(text.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) return null
  return (hours * 60 + minutes) % (24 * 60)
}

/** Plages d'un jour → « 11:00-14:00, 17:00-23:00 » ; vide = fermé. */
export const rangesToText = (ranges: { opensAtMinute: number; closesAtMinute: number }[]) =>
  ranges
    .map((r) => `${minuteToClock(r.opensAtMinute)}-${minuteToClock(r.closesAtMinute)}`)
    .join(', ')

/**
 * « 11:00-14:00, 17:00-1:00 » → plages du jour (une fermeture avant l'ouverture finit le lendemain).
 * Vide : fermé ce jour-là. `{ error }` si une plage est illisible.
 */
export function textToRanges(
  text: string,
): { ranges: { opensAtMinute: number; closesAtMinute: number }[] } | { error: string } {
  const parts = text
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean)
  const ranges = []
  for (const part of parts) {
    const [opens, closes, extra] = part.split(/\s*[-–à]\s*/)
    const opensAtMinute = clockToMinute(opens ?? '')
    const closesAtMinute = clockToMinute(closes ?? '')
    if (extra !== undefined || opensAtMinute === null || closesAtMinute === null)
      return { error: `« ${part} » : écris la plage comme 14:00-23:00` }
    if (opensAtMinute === closesAtMinute)
      return { error: `« ${part} » : l’ouverture et la fermeture sont à la même heure` }
    ranges.push({ opensAtMinute, closesAtMinute })
  }
  return { ranges }
}

/** Centimes → « 5 », « 2,50 » ; null → vide. */
export const centsToEuros = (cents: number | null) =>
  cents === null ? '' : (cents / 100).toFixed(cents % 100 ? 2 : 0).replace('.', ',')

/** « 2,50 », « 2.5 €», « 3 » → centimes ; vide → null ; NaN si illisible. */
export function eurosToCents(text: string) {
  const clean = text.replace(/€/g, '').replace(',', '.').trim()
  if (!clean) return null
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN
  return Math.round(Number(clean) * 100)
}
