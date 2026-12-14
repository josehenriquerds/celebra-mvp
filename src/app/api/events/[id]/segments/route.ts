import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { applySegmentRules, parseSegmentInput, serializeSegment } from '@/server/segment-rules'

type RouteContext = { params: Promise<{ id: string }> }

// GET /api/events/:id/segments - lista os segmentos do evento
export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id: eventId } = await params
    const segments = await prisma.segmentTag.findMany({
      where: { eventId },
      include: { _count: { select: { guests: true } } },
      orderBy: { name: 'asc' },
    })
    return NextResponse.json(segments.map(serializeSegment))
  } catch (error) {
    console.error('Error fetching segments:', error)
    return NextResponse.json({ error: 'Failed to fetch segments' }, { status: 500 })
  }
}

// POST /api/events/:id/segments - cria segmento e calcula os membros
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: eventId } = await params
    const { name, rules } = parseSegmentInput(await request.json())

    if (!name || !rules) {
      return NextResponse.json({ error: 'Informe o nome e as regras do segmento' }, { status: 400 })
    }

    const segment = await prisma.segmentTag.create({
      data: { eventId, name, ruleJson: rules },
    })
    const count = await applySegmentRules(segment.id, eventId, rules)

    return NextResponse.json(serializeSegment({ ...segment, _count: { guests: count } }), { status: 201 })
  } catch (error) {
    console.error('Error creating segment:', error)
    return NextResponse.json({ error: 'Failed to create segment' }, { status: 500 })
  }
}
