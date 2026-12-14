import { readFile } from 'fs/promises'
import path from 'path'
import { NextResponse } from 'next/server'
import { uploadDir } from '@/server/uploads'

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

/**
 * Serve imagens enviadas depois do build (o `next start` só serve de /public o que já existia no build).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!/^[a-f0-9]{32}-\d+\.(jpg|png|webp)$/.test(file)) return new NextResponse('Not found', { status: 404 })
  try {
    const data = await readFile(path.join(uploadDir(), file))
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new NextResponse('Not found', { status: 404 })
  }
}
