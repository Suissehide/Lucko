import { describe, expect, it } from 'vitest'
import { type PodResult, pairPods, podPlacesError, podSizes, podStandings } from './tournamentPods'

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }))

describe('pods Commander', () => {
  it('fait des tables de 4, complète par des 3, jamais de 5', () => {
    expect(podSizes(8)).toEqual([4, 4])
    expect(podSizes(9)).toEqual([3, 3, 3])
    expect(podSizes(10)).toEqual([4, 3, 3])
    expect(podSizes(11)).toEqual([4, 4, 3])
    expect(podSizes(5)).toEqual([3, 2])
    for (let n = 6; n <= 40; n++) {
      const sizes = podSizes(n)
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n)
      expect(sizes.every((s) => s === 3 || s === 4)).toBe(true)
    }
  })

  it('compte les points par place et les nulles', () => {
    const pods: PodResult[] = [
      { round: 1, seats: ['p1', 'p2', 'p3', 'p4'], places: [2, 1, 3, 4], draw: false },
      { round: 1, seats: ['p5', 'p6', 'p7'], places: null, draw: true },
    ]
    const s = podStandings(players(7), pods)
    expect(s[0]).toMatchObject({ id: 'p2', points: 4, wins: 1 })
    expect(s.find((r) => r.id === 'p1')?.points).toBe(2)
    expect(s.find((r) => r.id === 'p6')).toMatchObject({ points: 1, draws: 1 })
  })

  it('évite de remettre les mêmes joueurs à la même table', () => {
    const list = players(8)
    const pods: PodResult[] = []
    for (let round = 1; round <= 2; round++) {
      for (const t of pairPods(list, pods, round, 'graine'))
        pods.push({ round, seats: t.seats, places: t.seats.map((_, i) => i + 1), draw: false })
    }
    const [a, b] = pods.slice(0, 2).map((p) => new Set(p.seats))
    for (const pod of pods.slice(2)) {
      // Avec 8 joueurs en 2 tables, chaque table de la ronde 2 mélange les deux tables de la ronde 1
      const fromA = pod.seats.filter((id) => a?.has(id)).length
      const fromB = pod.seats.filter((id) => b?.has(id)).length
      expect(fromA).toBe(2)
      expect(fromB).toBe(2)
    }
  })

  it('n’apparie plus un joueur retiré et reste reproductible', () => {
    const list = players(9).map((p) => (p.id === 'p3' ? { ...p, dropped: true } : p))
    const tables = pairPods(list, [], 1, 'x')
    expect(tables.flatMap((t) => t.seats)).not.toContain('p3')
    expect(tables.map((t) => t.seats.length)).toEqual([4, 4])
    expect(pairPods(list, [], 1, 'x')).toEqual(tables)
  })

  it('vérifie les places saisies', () => {
    expect(podPlacesError(4, [1, 2, 3, 4])).toBeNull()
    expect(podPlacesError(4, [1, 2, 2, 4])).toBeNull()
    expect(podPlacesError(4, [2, 2, 3, 4])).toMatch(/vainqueur/)
    expect(podPlacesError(3, [1, 2, 4])).toMatch(/1 à 3/)
    expect(podPlacesError(3, [1, 2])).toMatch(/chaque joueur/)
  })
})
