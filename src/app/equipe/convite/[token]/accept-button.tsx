'use client'

import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function AcceptInviteButton({ token, userName }: { token: string; userName: string | null }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function accept() {
    setLoading(true)
    setError(null)
    const response = await fetch('/api/team-invites/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    const body = (await response.json().catch(() => ({}))) as { error?: string; eventId?: string }
    if (!response.ok || !body.eventId) {
      setError(body.error ?? 'Não foi possível aceitar')
      setLoading(false)
      return
    }
    window.location.replace(`/events/${body.eventId}`)
  }

  return (
    <div className="space-y-2">
      <Button variant="default" className="w-full" onClick={accept} disabled={loading}>
        {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
        Entrar na equipe{userName ? ` como ${userName.split(' ')[0]}` : ''}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
