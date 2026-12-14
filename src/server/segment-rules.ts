import 'server-only'
import { type Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * Regras de segmento (DSL salva em segment_tags.rules_dsl) traduzidas para filtros do Prisma.
 * Usado ao criar, editar, pré-visualizar e recalcular segmentos.
 */

export type SegmentRule = { field: string; operator: string; value: string }
export type SegmentRuleGroup = { and?: SegmentRule[] }

const GUEST_FIELDS = new Set(['rsvp', 'children', 'seats', 'optOut', 'inviteStatus', 'transportNeeded'])
const CONTACT_FIELDS = new Set(['isVip', 'relation', 'fullName', 'email'])
const ENGAGEMENT_FIELDS = new Set(['tier', 'value'])

export function isSegmentRuleGroup(value: unknown): value is SegmentRuleGroup {
  if (!value || typeof value !== 'object') return false
  const and = (value as SegmentRuleGroup).and
  if (and === undefined) return true
  return (
    Array.isArray(and) &&
    and.every(
      (rule) =>
        rule &&
        typeof rule.field === 'string' &&
        typeof rule.operator === 'string' &&
        typeof rule.value === 'string'
    )
  )
}

function typed(value: string): string | number | boolean {
  if (value === 'true') return true
  if (value === 'false') return false
  if (value.trim() !== '' && !Number.isNaN(Number(value))) return Number(value)
  return value
}

function comparison(operator: string, value: string | number | boolean) {
  switch (operator) {
    case 'contains':
      return { contains: String(value), mode: 'insensitive' as const }
    case 'gt':
      return { gt: value }
    case 'lt':
      return { lt: value }
    case 'gte':
      return { gte: value }
    case 'lte':
      return { lte: value }
    default:
      return { equals: value }
  }
}

function ruleToWhere(rule: SegmentRule, eventId: string): Prisma.GuestWhereInput | null {
  const { field, operator } = rule
  const value = typed(rule.value)

  if (field === 'household') {
    const hasHousehold = operator === 'eq' ? value === true : value !== true
    return { contact: { householdId: hasHousehold ? { not: null } : null } }
  }

  const [parent, child] = field.includes('.') ? field.split('.') : [null, field]

  if (parent === 'contact' && child && CONTACT_FIELDS.has(child)) {
    return { contact: { [child]: comparison(operator, value) } }
  }

  if (parent === 'engagementScore' && child && ENGAGEMENT_FIELDS.has(child)) {
    return {
      contact: { engagementScores: { some: { eventId, [child]: comparison(operator, value) } } },
    }
  }

  if (!parent && GUEST_FIELDS.has(field)) {
    return { [field]: comparison(operator, value) }
  }

  // Campo desconhecido: ignorado para não quebrar a consulta
  return null
}

export function buildSegmentWhere(eventId: string, rules: SegmentRuleGroup): Prisma.GuestWhereInput {
  const conditions = (rules.and ?? [])
    .map((rule) => ruleToWhere(rule, eventId))
    .filter((c): c is Prisma.GuestWhereInput => c !== null)
  return { eventId, ...(conditions.length > 0 && { AND: conditions }) }
}

/** Recalcula os membros de um segmento. Devolve a quantidade de convidados. */
export async function applySegmentRules(segmentId: string, eventId: string, rules: SegmentRuleGroup) {
  const matchingGuests = await prisma.guest.findMany({
    where: buildSegmentWhere(eventId, rules),
    select: { id: true },
  })

  await prisma.$transaction([
    prisma.guestTag.deleteMany({ where: { tagId: segmentId } }),
    prisma.guestTag.createMany({
      data: matchingGuests.map((g) => ({ guestId: g.id, tagId: segmentId })),
      skipDuplicates: true,
    }),
  ])

  return matchingGuests.length
}

/** Lê o corpo enviado pela tela ({ name, criteria }) ou pelo formato antigo ({ label, rules }). */
export function parseSegmentInput(body: unknown) {
  const input = (body ?? {}) as Record<string, unknown>
  const name = (input.name ?? input.label) as string | undefined
  // Aceita também as regras soltas no corpo: { and: [...] }
  const rules = (input.criteria ?? input.rules ?? (Array.isArray(input.and) ? { and: input.and } : undefined)) as unknown
  return {
    name: typeof name === 'string' ? name.trim() : undefined,
    rules: rules === undefined ? undefined : isSegmentRuleGroup(rules) ? rules : null,
  }
}

type SegmentRow = {
  id: string
  eventId: string
  name: string
  ruleJson: Prisma.JsonValue
  isDynamic: boolean
  createdAt: Date
  updatedAt: Date
  _count?: { guests: number }
}

/** Formato devolvido para a tela (inclui aliases label/rules usados pelo frontend). */
export function serializeSegment(segment: SegmentRow) {
  const rules = isSegmentRuleGroup(segment.ruleJson) ? segment.ruleJson : { and: [] }
  return {
    ...segment,
    label: segment.name,
    description: null as string | null,
    rules,
    criteria: rules,
    _count: segment._count ?? { guests: 0 },
  }
}
