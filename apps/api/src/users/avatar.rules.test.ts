import { describe, expect, it } from 'vitest'
import { avatarVerdict, type ImageScores, imageType } from './avatar.rules'

const clean: ImageScores = { sexual: 0.01, 'violence/graphic': 0.01 }

describe('avatarVerdict', () => {
  it('valide une photo sans risque', () => {
    expect(avatarVerdict(clean)).toBe('APPROVED')
  })

  it('refuse le contenu explicite ou sanglant', () => {
    expect(avatarVerdict({ ...clean, sexual: 0.95 })).toBe('REJECTED')
    expect(avatarVerdict({ ...clean, 'violence/graphic': 0.9 })).toBe('REJECTED')
  })

  it("publie les cas douteux et les photos non analysées, sans attendre d'admin", () => {
    expect(avatarVerdict({ ...clean, sexual: 0.5 })).toBe('APPROVED')
    expect(avatarVerdict(null)).toBe('APPROVED')
  })
})

describe('imageType', () => {
  const bytes = (...parts: (number[] | string)[]) =>
    new Uint8Array(
      parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)),
    )

  it('reconnaît JPEG, PNG et WebP à leur signature', () => {
    expect(imageType(bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg')
    expect(imageType(bytes([0x89], 'PNG', [0x0d, 0x0a]))?.mime).toBe('image/png')
    expect(imageType(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))?.mime).toBe('image/webp')
  })

  it('refuse le reste, même annoncé comme image', () => {
    expect(imageType(bytes('<html><script>'))).toBeNull()
    expect(imageType(bytes('GIF89a'))).toBeNull()
    expect(imageType(new Uint8Array())).toBeNull()
  })
})
