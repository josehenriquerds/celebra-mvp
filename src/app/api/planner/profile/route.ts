import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { refreshSessionCookie } from '@/server/auth-session'
import { isSameOrigin } from '@/server/http'

const schema = z.object({
  isPlanner: z.boolean(),
  businessName: z.string().trim().max(80).nullish(),
})

/** PATCH /api/planner/profile — liga/desliga o modo cerimonialista */
export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const apiHost = await getApiHost(req)
  if (!apiHost) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 422 })

  const host = await prisma.host.update({
    where: { id: apiHost.hostId },
    data: { isPlanner: parsed.data.isPlanner, businessName: parsed.data.businessName || null },
    select: { isPlanner: true, businessName: true },
  })
  // Regrava a sessão para o próximo login já cair no painel certo
  return refreshSessionCookie(req, NextResponse.json(host))
}
