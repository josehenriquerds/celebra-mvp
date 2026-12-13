import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeResource } from '@/server/api-auth'

export const dynamic = 'force-dynamic'

// POST: Unassign guest from seat
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizeResource(request, 'seat', (await params).id)
  if (denied) return denied

  try {
    const seatId = (await params).id

    // Find assignment for this seat
    const assignment = await prisma.seatAssignment.findUnique({
      where: { seatId },
    })

    if (!assignment) {
      return NextResponse.json({ error: 'No assignment found for this seat' }, { status: 404 })
    }

    // Delete assignment
    await prisma.seatAssignment.delete({
      where: { id: assignment.id },
    })

    return NextResponse.json({
      success: true,
      message: 'Guest unassigned successfully',
    })
  } catch (error) {
    console.error('Error unassigning guest:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
