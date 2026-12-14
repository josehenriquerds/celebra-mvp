import { describe, expect, it, vi } from 'vitest'
import { formatCents, parseReaisToCents } from '@/lib/format/money'
import { categoryFromSlug, categorySlug, citySlug, slugify } from '@/lib/seo/slugs'
import { canHostDecide, canPartnerReply } from '@/server/quotes'
import { canReview } from '@/server/reviews'
import { groupByCity } from '@/server/seo/directory'
import { hashInviteToken, inviteUrl, ROLE_RANK } from '@/server/team/invites'

// vi.mock é içado para antes dos imports
vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

describe('slugs', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('  Vitória — Praia do Canto! ')).toBe('vitoria-praia-do-canto')
    expect(citySlug('São Paulo', 'SP')).toBe('sao-paulo-sp')
  })

  it('ida e volta de categoria', () => {
    const slug = categorySlug('Buffet')
    expect(categoryFromSlug(slug)).toBe('Buffet')
    expect(categoryFromSlug('nao-existe')).toBeUndefined()
  })
})

describe('groupByCity', () => {
  it('junta grafias com e sem acento e conta categorias', () => {
    const cities = groupByCity([
      { city: 'Vitória', state: 'ES', categories: ['Buffet', 'Decoração'] },
      { city: 'Vitoria', state: 'ES', categories: ['Buffet'] },
      { city: 'Serra', state: 'ES', categories: ['Fotografia'] },
    ])
    expect(cities).toHaveLength(2)
    expect(cities[0]).toMatchObject({ slug: 'vitoria-es', count: 2 })
    expect(cities[0]!.categories[0]).toMatchObject({ category: 'Buffet', count: 2 })
  })
})

describe('orçamentos', () => {
  it('anfitrião só aceita ou recusa depois da resposta', () => {
    expect(canHostDecide('enviado', 'accept')).toBe(false)
    expect(canHostDecide('respondido', 'accept')).toBe(true)
    expect(canHostDecide('respondido', 'decline')).toBe(true)
    expect(canHostDecide('enviado', 'cancel')).toBe(true)
    expect(canHostDecide('aceito', 'cancel')).toBe(false)
  })

  it('fornecedor só responde pedido aberto', () => {
    expect(canPartnerReply('enviado')).toBe(true)
    expect(canPartnerReply('respondido')).toBe(true)
    expect(canPartnerReply('cancelado')).toBe(false)
    expect(canPartnerReply('aceito')).toBe(false)
  })
})

describe('avaliações', () => {
  it('só depois da data do evento', () => {
    const now = new Date('2027-01-10T12:00:00Z')
    expect(canReview(new Date('2027-01-09T20:00:00Z'), now)).toBe(true)
    expect(canReview(new Date('2027-01-11T20:00:00Z'), now)).toBe(false)
  })
})

describe('dinheiro', () => {
  it('converte reais para centavos', () => {
    expect(parseReaisToCents('1.234,56')).toBe(123456)
    expect(parseReaisToCents('R$ 4500')).toBe(450000)
    expect(parseReaisToCents('12,5')).toBe(1250)
    expect(parseReaisToCents('15.000')).toBe(1500000)
    expect(parseReaisToCents('1.234.567')).toBe(123456700)
    expect(parseReaisToCents('12.5')).toBe(1250)
    expect(parseReaisToCents('')).toBeNull()
    expect(parseReaisToCents('abc')).toBeNull()
  })

  it('formata centavos', () => {
    expect(formatCents(123456)).toMatch(/1\.234,56/)
    expect(formatCents(null)).toBe('—')
  })
})

describe('convites de equipe', () => {
  it('guarda só o hash do token', () => {
    const hash = hashInviteToken('abc')
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(hash).not.toContain('abc')
    expect(inviteUrl('abc', 'https://app.test')).toBe('https://app.test/equipe/convite/abc')
  })

  it('hierarquia de papéis', () => {
    expect(ROLE_RANK.OWNER).toBeGreaterThan(ROLE_RANK.ADMIN)
    expect(ROLE_RANK.ADMIN).toBeGreaterThan(ROLE_RANK.STAFF)
  })
})
