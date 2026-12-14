import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { applySegmentRules, isSegmentRuleGroup } from '@/server/segment-rules'

type RouteContext = { params: Promise<{ id: string; segmentId: string }> }

// POST /api/events/:id/segments/:segmentId/rebuild - recalcula os membros do segmento
export async function POST(_request: NextRequest, { params }: RouteContext) {
  const { id: eventId, segmentId } = await params
  const segment = await prisma.segmentTag.findFirst({ where: { id: segmentId, eventId } })
  if (!segment) {
    return NextResponse.json({ error: 'Segmento não encontrado' }, { status: 404 })
  }
  const rules = isSegmentRuleGroup(segment.ruleJson) ? segment.ruleJson : { and: [] }
  const memberCount = await applySegmentRules(segment.id, eventId, rules)
  return NextResponse.json({ success: true, memberCount, lastUpdatedAt: new Date().toISOString() })
}
