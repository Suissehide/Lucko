import { describe, expect, it } from 'vitest'
import { closureCreateSchema, openingRangeSchema, venueInfoUpdateSchema } from './venueManage'

describe('venueInfoUpdateSchema', () => {
  it('transforme les champs vides en null pour les retirer', () => {
    expect(
      venueInfoUpdateSchema.parse({ phone: '  ', website: '', description: ' Salle TCG ' }),
    ).toEqual({ phone: null, website: null, description: 'Salle TCG' })
  })

  it('refuse un lien qui n’en est pas un et un tarif négatif', () => {
    expect(venueInfoUpdateSchema.safeParse({ website: 'mon-site' }).success).toBe(false)
    expect(venueInfoUpdateSchema.safeParse({ playFeeCents: -100 }).success).toBe(false)
  })
})

describe('openingRangeSchema', () => {
  it('refuse une plage qui ouvre et ferme à la même heure', () => {
    expect(
      openingRangeSchema.safeParse({ weekday: 1, opensAtMinute: 600, closesAtMinute: 600 }).success,
    ).toBe(false)
  })
})

describe('closureCreateSchema', () => {
  const base = {
    startsOn: '2026-12-24',
    endsOn: '2026-12-26',
    kind: 'CLOSED',
    label: 'Noël',
    note: '',
    opensAtMinute: null,
    closesAtMinute: null,
  } as const

  it('accepte une fermeture sur plusieurs jours', () => {
    expect(closureCreateSchema.parse(base).note).toBeNull()
  })

  it('refuse une fin avant le début', () => {
    expect(closureCreateSchema.safeParse({ ...base, endsOn: '2026-12-20' }).success).toBe(false)
  })

  it('exige les horaires d’une journée aux horaires modifiés', () => {
    expect(closureCreateSchema.safeParse({ ...base, kind: 'SPECIAL_HOURS' }).success).toBe(false)
    expect(
      closureCreateSchema.safeParse({
        ...base,
        kind: 'SPECIAL_HOURS',
        opensAtMinute: 840,
        closesAtMinute: 1080,
      }).success,
    ).toBe(true)
  })
})
