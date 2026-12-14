// @vitest-environment node
import { encode, type JWT } from 'next-auth/jwt'
import { describe, expect, it } from 'vitest'
import { decodePartnerSession, encodePartnerSession, partnerCookieName, readPartnerCookie } from '@/lib/partner-session'

process.env.NEXTAUTH_SECRET ??= 'x'.repeat(40)

describe('sessão do fornecedor', () => {
  it('codifica e decodifica', async () => {
    const value = await encodePartnerSession({ partnerId: 'p1', companyName: 'Buffet' })
    expect(await decodePartnerSession(value)).toEqual({ partnerId: 'p1', companyName: 'Buffet' })
  })

  it('não aceita o cookie de sessão do anfitrião', async () => {
    const hostCookie = await encode({ token: { partnerId: 'p1' } as unknown as JWT, secret: process.env.NEXTAUTH_SECRET! })
    expect(await decodePartnerSession(hostCookie)).toBeNull()
    expect(await decodePartnerSession('lixo')).toBeNull()
    expect(await decodePartnerSession(undefined)).toBeNull()
  })

  it('lê o cookie seguro ou o comum', () => {
    const jar = new Map([[partnerCookieName(false), { value: 'v' }]])
    expect(readPartnerCookie({ get: (name) => jar.get(name) })).toBe('v')
  })
})
