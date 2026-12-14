import 'server-only'
import crypto from 'crypto'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
// A extensão vem do tipo validado, nunca do nome enviado (evita gravar .html/.svg)
export const IMAGE_EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UploadError'
  }
}

export function uploadDir() {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
}

export function validateImage(file: File) {
  if (!IMAGE_EXTENSION_BY_TYPE[file.type]) {
    throw new UploadError(`Tipo de arquivo não permitido: ${file.type || 'desconhecido'}. Use JPG, PNG ou WEBP.`)
  }
  if (file.size > MAX_IMAGE_SIZE) throw new UploadError(`Arquivo muito grande: ${file.name}. Máximo 5MB.`)
}

/** Descobre o formato pelos primeiros bytes (não confia no tipo enviado pelo navegador). */
export function sniffImageExtension(bytes: Uint8Array): '.jpg' | '.png' | '.webp' | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return '.jpg'
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG' && bytes[4] === 0x0d && bytes[5] === 0x0a) return '.png'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return '.webp'
  return null
}

/**
 * Grava a imagem no disco local e devolve a URL pública (/uploads/...).
 * Em produção serverless troque por um storage externo (S3/R2): ver docs/PRODUCAO.md.
 */
export async function saveImage(file: File) {
  validateImage(file)
  const buffer = Buffer.from(await file.arrayBuffer())
  const extension = sniffImageExtension(buffer)
  if (!extension) throw new UploadError('O arquivo não é uma imagem JPG, PNG ou WEBP válida.')
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 32)
  const filename = `${hash}-${Date.now()}${extension}`
  const dir = uploadDir()
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, filename), buffer)
  return { url: `/uploads/${filename}`, filename, originalName: file.name, size: file.size, type: file.type }
}
