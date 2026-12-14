import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeResource } from '@/server/api-auth'
import { applySegmentRules, parseSegmentInput, serializeSegment } from '@/server/segment-rules'

type RouteContext = { params: Promise<{ id: string }> }

// GET /api/segments/:id
export async function GET(request: NextRequest, { params }: RouteContext) {
  const { id } = await params
  const denied = await authorizeResource(request, 'segment', id)
  if (denied) return denied

  const segment = await prisma.segmentTag.findUnique({
    where: { id },
    include: { _count: { select: { guests: true } } },
  })
  return NextResponse.json(serializeSegment(segment!))
}

// PATCH /api/segments/:id - renomeia e/ou troca as regras (recalcula membros)
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params
  const denied = await authorizeResource(request, 'segment', id)
  if (denied) return denied

  try {
    const { name, rules } = parseSegmentInput(await request.json())
    if (rules === null) {
      return NextResponse.json({ error: 'Regras inválidas' }, { status: 400 })
    }

    const segment = await prisma.segmentTag.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(rules && { ruleJson: rules }),
      },
    })

    const count = rules
      ? await applySegmentRules(segment.id, segment.eventId, rules)
      : await prisma.guestTag.count({ where: { tagId: id } })

    return NextResponse.json(serializeSegment({ ...segment, _count: { guests: count } }))
  } catch (error) {
    console.error('Error updating segment:', error)
    return NextResponse.json({ error: 'Failed to update segment' }, { status: 500 })
  }
}

// DELETE /api/segments/:id
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const { id } = await params
  const denied = await authorizeResource(request, 'segment', id)
  if (denied) return denied

  try {
    await prisma.segmentTag.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting segment:', error)
    return NextResponse.json({ error: 'Failed to delete segment' }, { status: 500 })
  }
}
