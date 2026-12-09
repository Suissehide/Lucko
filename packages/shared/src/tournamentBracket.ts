import type { Pairing } from './tournament'

// Élimination directe (LKO-66) : bracket seedé, byes de bracket, top 8 / top 4 après les rondes suisses,
// et classement final qui place d'abord le bracket, puis le reste dans l'ordre du suisse.

export const TOP_CUTS = [0, 4, 8] as const
export type TopCut = (typeof TOP_CUTS)[number]

/** Plus petite puissance de 2 supérieure ou égale à `n` (au moins 2). */
export const bracketSize = (n: number) => 2 ** Math.max(1, Math.ceil(Math.log2(Math.max(2, n))))

/** Nombre de rondes d'un bracket de `n` joueurs : 8 → 3 (quarts, demies, finale). */
export const bracketRounds = (n: number) => Math.log2(bracketSize(n))

/** Ordre des têtes de série dans un bracket : 8 → 1, 8, 4, 5, 2, 7, 3, 6 (1 et 2 ne se croisent qu'en finale). */
export function bracketSeedOrder(size: number): number[] {
  let order = [1, 2]
  while (order.length < size) {
    const next = order.length * 2 + 1
    order = order.flatMap((seed) => [seed, next - seed])
  }
  return order
}

/**
 * Première ronde d'un bracket : `seeds` dans l'ordre des têtes de série (1re d'abord). Si l'effectif
 * n'est pas une puissance de 2, les meilleures têtes de série passent la ronde (bye).
 */
export function firstBracketRound(seeds: string[]): Pairing[] {
  const order = bracketSeedOrder(bracketSize(seeds.length))
  const at = (seed: number) => seeds[seed - 1] ?? null
  const tables: Pairing[] = []
  for (let i = 0; i < order.length; i += 2) {
    const a = at(order[i] as number)
    const b = at(order[i + 1] as number)
    if (a) tables.push({ table: tables.length + 1, a, b })
    else if (b) tables.push({ table: tables.length + 1, a: b, b: null })
  }
  return tables
}

export type BracketMatch = {
  table: number
  a: string
  b: string | null
  winsA: number | null
  winsB: number | null
}

/** Vainqueur d'un match d'élimination ; null tant qu'il n'est pas joué ou en cas d'égalité. */
export function bracketWinner(m: BracketMatch) {
  if (m.b === null) return m.a
  if (m.winsA === null || m.winsB === null || m.winsA === m.winsB) return null
  return m.winsA > m.winsB ? m.a : m.b
}

/** Ronde suivante : les vainqueurs, dans l'ordre des tables, s'affrontent deux par deux. */
export function nextBracketRound(previous: BracketMatch[]): Pairing[] {
  const winners = [...previous].sort((x, y) => x.table - y.table).map(bracketWinner)
  if (winners.some((w) => w === null)) throw new Error('Un match de la ronde n’a pas de vainqueur')
  const ids = winners as string[]
  if (ids.length < 2) throw new Error('Le bracket est terminé')
  return Array.from({ length: ids.length / 2 }, (_, i) => ({
    table: i + 1,
    a: ids[2 * i] as string,
    b: ids[2 * i + 1] as string,
  }))
}

/** Bracket terminé : la dernière ronde n'a qu'un match et il a un vainqueur. */
export const bracketChampion = (lastRound: BracketMatch[]) =>
  lastRound.length === 1 ? bracketWinner(lastRound[0] as BracketMatch) : null

/**
 * Classement final : le vainqueur, le finaliste, puis les perdants de chaque ronde en remontant
 * (demies 3-4, quarts 5-8), départagés par leur place au suisse ; enfin les autres, dans l'ordre du suisse.
 * `swissOrder` : ids dans l'ordre du classement suisse (ou des têtes de série en élimination directe).
 */
export function finalOrder(swissOrder: string[], bracket: BracketMatch[][]): string[] {
  const seed = new Map(swissOrder.map((id, i) => [id, i]))
  const bySeed = (x: string, y: string) =>
    (seed.get(x) ?? Number.MAX_SAFE_INTEGER) - (seed.get(y) ?? Number.MAX_SAFE_INTEGER)
  const placed: string[] = []
  const last = bracket.at(-1)
  const champion = last ? bracketChampion(last) : null
  if (champion) placed.push(champion)
  for (let r = bracket.length - 1; r >= 0; r--) {
    const losers = (bracket[r] as BracketMatch[])
      .map((m) => {
        const winner = bracketWinner(m)
        return winner && m.b ? (winner === m.a ? m.b : m.a) : null
      })
      .filter((id): id is string => !!id && !placed.includes(id))
      .sort(bySeed)
    placed.push(...losers)
  }
  return [...placed, ...swissOrder.filter((id) => !placed.includes(id))]
}
