import { describe, expect, it, vi } from 'vitest'

// Les jetons importent React Native (polices, icônes) : inutile pour ce SVG
vi.mock('react-native', () => ({
  Platform: { OS: 'web', select: (o: { web?: unknown; default?: unknown }) => o.web ?? o.default },
}))
vi.mock('lucide-react-native', () => ({ Check: {}, CircleAlert: {}, Info: {}, TriangleAlert: {} }))

import { venuePinBox, venuePinSvg } from './mapStyle'

describe('venuePinSvg', () => {
  const circles = (svg: string) => svg.match(/<circle/g)?.length ?? 0

  it('ajoute le badge partenaire et le double contour du lieu choisi', () => {
    const base = venuePinSvg({ type: 'CAFE', size: 26 })
    expect(circles(venuePinSvg({ type: 'CAFE', size: 26, partner: true }))).toBe(circles(base) + 1)
    expect(circles(venuePinSvg({ type: 'CAFE', size: 26, selected: true }))).toBe(circles(base) + 2)
  })

  it('a un cadre à la taille annoncée', () => {
    expect(venuePinSvg({ type: 'GAME_BAR', size: 22 })).toContain(`width="${venuePinBox(22)}"`)
  })
})
