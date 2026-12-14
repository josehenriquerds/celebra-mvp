import type { Prisma } from '@prisma/client'

const FLAG_LABELS: Record<string, string> = {
  gluten_free: 'Sem glúten',
  lactose_free: 'Sem lactose',
  vegetarian: 'Vegetariano',
  vegan: 'Vegano',
  kosher: 'Kosher',
  halal: 'Halal',
}

/**
 * Converte o JSON de restrições alimentares de um contato em texto legível.
 * Aceita string, lista ou objeto `{ note, gluten_free: true, ... }`.
 */
export function restrictionsToText(value: Prisma.JsonValue | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string').join(', ')
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const flags = Object.entries(record)
      .filter(([key, v]) => key !== 'note' && v === true)
      .map(([key]) => FLAG_LABELS[key] ?? key.replace(/_/g, ' '))
    const note = typeof record.note === 'string' ? record.note.trim() : ''
    return [...flags, note].filter(Boolean).join(' · ')
  }
  return ''
}

/** Grava o texto livre como `note`, preservando marcações estruturadas já existentes. */
export function restrictionsFromText(
  text: string | null,
  previous: Prisma.JsonValue | null | undefined
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  const base =
    previous && typeof previous === 'object' && !Array.isArray(previous)
      ? (previous as Prisma.JsonObject)
      : {}
  return { ...base, note: text?.trim() ?? '' } as Prisma.InputJsonValue
}
