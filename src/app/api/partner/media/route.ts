import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isSameOrigin, requirePartner } from '@/server/partner/auth'
import { refreshProfileScore } from '@/server/partner/profile'
import { saveImage, UploadError } from '@/server/uploads'

const MAX_GALLERY = 12

/** POST /api/partner/media (multipart: file, type=logo|cover|gallery) */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const { partner, response } = await requirePartner(req)
  if (!partner) return response

  const form = await req.formData()
  const file = form.get('file')
  const type = form.get('type')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Envie uma imagem' }, { status: 400 })
  if (type !== 'logo' && type !== 'cover' && type !== 'gallery') {
    return NextResponse.json({ error: 'Tipo inválido' }, { status: 400 })
  }

  if (type === 'gallery') {
    const count = await prisma.vendorMedia.count({ where: { vendorId: partner.id, type: 'gallery' } })
    if (count >= MAX_GALLERY) return NextResponse.json({ error: `Máximo de ${MAX_GALLERY} fotos na galeria` }, { status: 400 })
  }

  try {
    const saved = await saveImage(file)
    if (type !== 'gallery') await prisma.vendorMedia.deleteMany({ where: { vendorId: partner.id, type } })
    const last = await prisma.vendorMedia.findFirst({
      where: { vendorId: partner.id, type },
      orderBy: { sortOrder: 'desc' },
    })
    const media = await prisma.vendorMedia.create({
      data: { vendorId: partner.id, type, url: saved.url, alt: partner.companyName, sortOrder: (last?.sortOrder ?? -1) + 1 },
    })
    await refreshProfileScore(partner.id)
    return NextResponse.json({ id: media.id, type: media.type, url: media.url })
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
}

/** DELETE /api/partner/media?id=... */
export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const deleted = await prisma.vendorMedia.deleteMany({ where: { id, vendorId: partner.id } })
  if (deleted.count === 0) return NextResponse.json({ error: 'Foto não encontrada' }, { status: 404 })
  await refreshProfileScore(partner.id)
  return NextResponse.json({ ok: true })
}
