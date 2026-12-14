import { NextResponse } from 'next/server'
import { clearPartnerSessionCookie } from '@/server/partner/auth'

/** POST /api/partner-auth/logout */
export async function POST() {
  return clearPartnerSessionCookie(NextResponse.json({ ok: true }))
}
