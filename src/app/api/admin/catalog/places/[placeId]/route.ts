import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizePlatformAdmin } from '@/server/api-auth'

const updateSchema = z.object({
  status: z.enum(['lead', 'contatado', 'parceiro', 'descartado']).optional(),
  notes: z.string().max(2000).nullable().optional(),
  vendorPartnerSlug: z.string().max(120).nullable().optional(),
})

/** PATCH /api/admin/catalog/places/:placeId — curadoria comercial de um lugar do catálogo */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ placeId: string }> }) {
  const denied = await authorizePlatformAdmin(request)
  if (denied) return denied

  const { placeId } = await params
  const parsed = updateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, { status: 400 })
  }

  const existing = await prisma.catalogPlace.findUnique({ where: { googlePlaceId: placeId } })
  if (!existing) return NextResponse.json({ error: 'Lugar não encontrado no catálogo' }, { status: 404 })

  let vendorPartnerId: string | null | undefined
  if (parsed.data.vendorPartnerSlug !== undefined) {
    if (parsed.data.vendorPartnerSlug === null || parsed.data.vendorPartnerSlug === '') {
      vendorPartnerId = null
    } else {
      const partner = await prisma.vendorPartner.findUnique({
        where: { slug: parsed.data.vendorPartnerSlug },
        select: { id: true },
      })
      if (!partner) return NextResponse.json({ error: 'Parceiro não encontrado' }, { status: 404 })
      vendorPartnerId = partner.id
    }
  }

  const updated = await prisma.catalogPlace.update({
    where: { googlePlaceId: placeId },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      ...(vendorPartnerId !== undefined
        ? { vendorPartnerId, ...(vendorPartnerId ? { status: 'parceiro' as const } : {}) }
        : {}),
    },
  })

  return NextResponse.json(updated)
}
