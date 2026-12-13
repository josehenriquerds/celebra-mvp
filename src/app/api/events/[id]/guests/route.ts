import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { normalizePhone } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { restrictionsToText } from '@/lib/restrictions'
import type { Prisma } from '@prisma/client'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const eventId = (await params).id
    const searchParams = request.nextUrl.searchParams

    // Filters
    const filter = searchParams.get('filter') // vip|children|pending|confirmed|no_phone
    const search = searchParams.get('search') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    // Build where clause
    const where: Prisma.GuestWhereInput = {
      eventId,
    }

    // Apply filters
    if (filter === 'vip') {
      where.contact = { isVip: true }
    } else if (filter === 'children') {
      where.children = { gt: 0 }
    } else if (filter === 'pending') {
      where.rsvp = 'pendente'
    } else if (filter === 'confirmed') {
      where.rsvp = 'sim'
    } else if (filter === 'no_phone') {
      where.contact = { phone: null }
    }

    // Search by name, phone, or email
    if (search) {
      where.contact = {
        ...(where.contact as Prisma.ContactWhereInput | undefined),
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }
    }

    // Fetch guests with pagination
    const [guests, total, groups] = await Promise.all([
      prisma.guest.findMany({
        where,
        include: {
          contact: {
            include: {
              household: true,
              engagementScores: {
                where: { eventId },
              },
            },
          },
          seatAssignments: {
            include: {
              seat: {
                include: {
                  table: true,
                },
              },
            },
          },
          tags: {
            include: {
              tag: true,
            },
          },
        },
        orderBy: [
          { contact: { isVip: 'desc' } },
          { rsvp: 'asc' },
          { contact: { fullName: 'asc' } },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.guest.count({ where }),
      prisma.segmentTag.findMany({
        where: {
          eventId,
          isDynamic: false,
        },
        include: {
          _count: {
            select: { guests: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ])

    // Format response
    const formattedGuests = guests.map((guest) => ({
      id: guest.id,
      eventId: guest.eventId,
      contact: {
        id: guest.contact.id,
        fullName: guest.contact.fullName,
        phone: guest.contact.phone,
        email: guest.contact.email,
        relation: guest.contact.relation,
        isVip: guest.contact.isVip,
        restrictions: restrictionsToText(guest.contact.restrictionsJson),
      },
      household: guest.contact.household
        ? {
            id: guest.contact.household.id,
            label: guest.contact.household.label,
            size: guest.contact.household.sizeCached,
          }
        : null,
      inviteStatus: guest.inviteStatus,
      rsvp: guest.rsvp,
      seats: guest.seats,
      children: guest.children,
      transportNeeded: guest.transportNeeded,
      optOut: guest.optOut,
      engagementScore: guest.contact.engagementScores[0]
        ? {
            value: guest.contact.engagementScores[0].value,
            tier: guest.contact.engagementScores[0].tier,
          }
        : null,
      table: guest.seatAssignments[0]?.seat.table
        ? {
            id: guest.seatAssignments[0].seat.table.id,
            label: guest.seatAssignments[0].seat.table.label,
          }
        : null,
      tags: guest.tags.map((gt) => ({
        id: gt.tag.id,
        name: gt.tag.name,
      })),
    }))

    const formattedGroups = groups.map((group) => ({
      id: group.id,
      name: group.name,
      guestCount: group._count.guests,
    }))

    const totalPages = limit > 0 ? Math.ceil(total / limit) : 1

    return NextResponse.json({
      items: formattedGuests,
      total,
      totalPages,
      page,
      limit,
      groups: formattedGroups,
      guests: formattedGuests,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('Error fetching guests:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

const newGuestSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe o nome').max(120),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')),
  relation: z.enum(['familia', 'amigo', 'trabalho', 'fornecedor']).optional().default('amigo'),
  isVip: z.boolean().optional().default(false),
  seats: z.number().int().min(1).max(20).optional().default(1),
  children: z.number().int().min(0).max(20).optional().default(0),
  householdLabel: z.string().trim().max(80).optional().or(z.literal('')),
})

const createGuestsSchema = z.union([
  newGuestSchema.transform((guest) => [guest]),
  z.object({ guests: z.array(newGuestSchema).min(1).max(1000) }).transform((body) => body.guests),
])

// POST /api/events/:id/guests - adiciona um convidado ({...}) ou vários ({ guests: [...] })
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: eventId } = await params
    const parsed = createGuestsSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados inválidos', details: parsed.error.flatten() },
        { status: 422 }
      )
    }

    const created: Array<{ id: string; fullName: string }> = []
    const skipped: Array<{ fullName: string; reason: string }> = []
    const householdCache = new Map<string, string>()

    for (const input of parsed.data) {
      let phone: string | null = null
      if (input.phone) {
        try {
          phone = normalizePhone(input.phone)
        } catch {
          skipped.push({ fullName: input.fullName, reason: 'Telefone inválido' })
          continue
        }
      }

      let householdId: string | null = null
      const label = input.householdLabel?.trim()
      if (label) {
        householdId = householdCache.get(label.toLowerCase()) ?? null
        if (!householdId) {
          const existing = await prisma.household.findFirst({
            where: { label, contacts: { some: { guests: { some: { eventId } } } } },
            select: { id: true },
          })
          householdId = existing?.id ?? (await prisma.household.create({ data: { label } })).id
          householdCache.set(label.toLowerCase(), householdId)
        }
      }

      // Mesmo telefone já na lista deste evento? Não duplica.
      // Contatos não são compartilhados entre anfitriões: cada inclusão cria o seu.
      if (phone) {
        const alreadyGuest = await prisma.guest.findFirst({
          where: { eventId, contact: { phone } },
          select: { id: true },
        })
        if (alreadyGuest) {
          skipped.push({ fullName: input.fullName, reason: 'Já está na lista' })
          continue
        }
      }

      const contact = await prisma.contact.create({
        data: {
          fullName: input.fullName,
          phone,
          email: input.email || null,
          relation: input.relation,
          isVip: input.isVip,
          householdId,
        },
      })

      const guest = await prisma.guest.create({
        data: { eventId, contactId: contact.id, seats: input.seats, children: input.children },
      })

      if (householdId) {
        await prisma.household.update({
          where: { id: householdId },
          data: { sizeCached: await prisma.contact.count({ where: { householdId } }) },
        })
      }

      created.push({ id: guest.id, fullName: contact.fullName })
    }

    return NextResponse.json({ created, skipped }, { status: created.length > 0 ? 201 : 200 })
  } catch (error) {
    console.error('Error creating guests:', error)
    return NextResponse.json({ error: 'Não foi possível adicionar os convidados' }, { status: 500 })
  }
}
