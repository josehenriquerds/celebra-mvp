import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { buildSegmentWhere, parseSegmentInput } from '@/server/segment-rules'

type RouteContext = { params: Promise<{ id: string }> }

// POST /api/events/:id/segments/preview - quantos convidados entram no segmento
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: eventId } = await params
    const { rules } = parseSegmentInput(await request.json())
    if (!rules) {
      return NextResponse.json({ error: 'Missing rules' }, { status: 400 })
    }
    const count = await prisma.guest.count({ where: buildSegmentWhere(eventId, rules) })
    return NextResponse.json({ count, guestCount: count })
  } catch (error) {
    console.error('Error previewing segment:', error)
    return NextResponse.json({ error: 'Failed to preview segment' }, { status: 500 })
  }
}
