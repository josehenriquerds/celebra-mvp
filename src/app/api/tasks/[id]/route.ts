import { NextResponse } from 'next/server'
import { authorizeResource } from '@/server/api-auth'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizeResource(request, 'task', (await params).id)
  if (denied) return denied

  const body = await request.json()

  // In a real app, update in database
  return NextResponse.json({
    id: (await params).id,
    ...body,
    updatedAt: new Date().toISOString(),
  })
}

export async function DELETE(_request: Request, { params: _params }: { params: { id: string } }) {
  const denied = await authorizeResource(_request, 'task', (await params).id)
  if (denied) return denied

  // In a real app, delete from database
  return NextResponse.json({ success: true })
}
