import { type NextRequest, NextResponse } from 'next/server'
import { saveImage, UploadError, validateImage } from '@/server/uploads'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const files = formData.getAll('files').filter((item): item is File => item instanceof File)

    if (files.length === 0) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 })
    }

    files.forEach(validateImage)
    const uploadedFiles = []
    for (const file of files) uploadedFiles.push(await saveImage(file))

    return NextResponse.json({ success: true, files: uploadedFiles })
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: 400 })
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Erro ao fazer upload do arquivo' }, { status: 500 })
  }
}
