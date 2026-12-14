import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// DELETE: Delete a group and all its assignments
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; groupId: string }> }
) {
  try {
    const { id: eventId, groupId } = await params

    const group = await prisma.segmentTag.findFirst({ where: { id: groupId, eventId }, select: { id: true } })
    if (!group) {
      return NextResponse.json({ error: 'Grupo não encontrado' }, { status: 404 })
    }

    // Delete all guest assignments first
    await prisma.guestTag.deleteMany({
      where: { tagId: groupId },
    })

    // Delete the group
    await prisma.segmentTag.delete({
      where: { id: groupId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting group:', error)
    return NextResponse.json({ error: 'Failed to delete group' }, { status: 500 })
  }
}
