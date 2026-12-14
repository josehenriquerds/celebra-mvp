import { describe, expect, it, vi } from 'vitest'
import { sniffImageExtension } from '@/server/uploads'

// vi.mock é içado para antes dos imports
vi.mock('server-only', () => ({}))

const bytes = (...values: Array<number | string>) =>
  new Uint8Array(values.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])))

describe('sniffImageExtension', () => {
  it('reconhece JPG, PNG e WEBP pelos bytes', () => {
    expect(sniffImageExtension(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('.jpg')
    expect(sniffImageExtension(bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a))).toBe('.png')
    expect(sniffImageExtension(bytes('RIFF', 0, 0, 0, 0, 'WEBPVP8 '))).toBe('.webp')
  })

  it('recusa HTML ou SVG disfarçado de imagem', () => {
    expect(sniffImageExtension(bytes('<html><script>'))).toBeNull()
    expect(sniffImageExtension(bytes('<svg xmlns='))).toBeNull()
    expect(sniffImageExtension(new Uint8Array())).toBeNull()
  })
})
