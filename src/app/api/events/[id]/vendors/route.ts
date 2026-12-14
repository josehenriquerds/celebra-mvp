import { Prisma } from '@prisma/client'
import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

// GET /api/events/:id/vendors - List all vendors for event
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const vendors = await prisma.vendor.findMany({
      where: { eventId: (await params).id },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
      orderBy: { name: 'asc' },
    })

    return NextResponse.json(vendors)
  } catch (error) {
    console.error('Error fetching vendors:', error)
    return NextResponse.json({ error: 'Failed to fetch vendors' }, { status: 500 })
  }
}

const createVendorSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().min(1).max(80),
    contact: z.string().trim().max(120).optional(),
    phone: z.string().trim().max(40).optional(),
    contractValue: z.number().nonnegative().nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
    // Origem no catálogo
    googlePlaceId: z.string().trim().regex(/^[A-Za-z0-9_-]{10,200}$/).optional(),
    vendorPartnerId: z.string().trim().min(1).max(64).optional(),
  })
  .refine((data) => data.contact || data.phone || data.googlePlaceId || data.vendorPartnerId, {
    message: 'Informe um contato',
    path: ['contact'],
  })

// POST /api/events/:id/vendors - Create new vendor
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params
  const parsed = createVendorSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Campos obrigatórios: nome, categoria e contato', details: parsed.error.flatten() },
      { status: 400 }
    )
  }
  const { name, category, contact, phone, contractValue, notes, googlePlaceId, vendorPartnerId } = parsed.data

  try {
    let partnerPhone: string | undefined
    if (vendorPartnerId) {
      const partner = await prisma.vendorPartner.findFirst({
        where: { id: vendorPartnerId, status: 'approved' },
        select: { phoneE164: true },
      })
      if (!partner) return NextResponse.json({ error: 'Parceiro não encontrado' }, { status: 404 })
      partnerPhone = partner.phoneE164
    }

    const vendor = await prisma.vendor.create({
      data: {
        eventId,
        name,
        phone: phone || contact || partnerPhone || '',
        category,
        contractValue: contractValue ?? null,
        notes: notes || null,
        googlePlaceId: googlePlaceId ?? null,
        vendorPartnerId: vendorPartnerId ?? null,
        status: googlePlaceId || vendorPartnerId ? 'pendente' : 'ativo',
      },
    })

    return NextResponse.json(vendor)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: 'Este fornecedor já está na sua lista' }, { status: 409 })
    }
    console.error('Error creating vendor:', error)
    return NextResponse.json({ error: 'Failed to create vendor' }, { status: 500 })
  }
}
