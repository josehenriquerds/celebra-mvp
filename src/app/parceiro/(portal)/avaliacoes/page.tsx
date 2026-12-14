'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Stars } from '@/components/ui/stars'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/components/ui/use-toast'
import { formatDateBR } from '@/lib/format/money'

interface PartnerReview {
  id: string
  rating: number
  comment: string | null
  authorName: string | null
  verified: boolean
  vendorReply: string | null
  createdAt: string
}

export default function PartnerReviewsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['partner-reviews'],
    queryFn: async () =>
      (await (await fetch('/api/partner/reviews')).json()) as {
        ratingAvg: number | null
        ratingCount: number
        reviews: PartnerReview[]
      },
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Avaliações</h1>
        <p className="text-sm text-muted-foreground">
          Só anfitriões que contrataram você pela Celebre avaliam, depois da data do evento.
        </p>
      </div>
      {isLoading ? (
        <Skeleton className="h-40 rounded-3xl" />
      ) : (
        <>
          <Card padding="none">
            <CardContent className="flex items-center gap-4 p-5">
              <span className="text-4xl font-semibold">{data?.ratingAvg ? data.ratingAvg.toFixed(1) : '—'}</span>
              <div>
                <Stars value={data?.ratingAvg ?? 0} size="size-5" />
                <p className="text-sm text-muted-foreground">{data?.ratingCount ?? 0} avaliação(ões)</p>
              </div>
            </CardContent>
          </Card>
          {data?.reviews.length === 0 && (
            <p className="text-sm text-muted-foreground">Você ainda não recebeu avaliações.</p>
          )}
          <div className="space-y-3">
            {data?.reviews.map((review) => <ReviewItem key={review.id} review={review} />)}
          </div>
        </>
      )}
    </div>
  )
}

function ReviewItem({ review }: { review: PartnerReview }) {
  const queryClient = useQueryClient()
  const [reply, setReply] = useState(review.vendorReply ?? '')
  const [editing, setEditing] = useState(false)

  async function save() {
    const response = await fetch(`/api/partner/reviews/${review.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply }),
    })
    if (!response.ok) {
      showToast({ title: 'Não foi possível responder', variant: 'destructive' })
      return
    }
    showToast({ title: 'Resposta publicada' })
    setEditing(false)
    await queryClient.invalidateQueries({ queryKey: ['partner-reviews'] })
  }

  return (
    <Card padding="none">
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Stars value={review.rating} />
          <span className="text-sm font-medium">{review.authorName ?? 'Anfitrião'}</span>
          {review.verified && (
            <span className="flex items-center gap-1 text-xs text-primary">
              <BadgeCheck className="size-3.5" /> Contratou pela Celebre
            </span>
          )}
          <span className="ml-auto text-xs text-muted-foreground">{formatDateBR(review.createdAt)}</span>
        </div>
        {review.comment && <p className="whitespace-pre-wrap text-sm">{review.comment}</p>}
        {review.vendorReply && !editing ? (
          <div className="border-l-2 border-primary pl-3 text-sm">
            <p className="font-medium">Sua resposta</p>
            <p className="text-muted-foreground">{review.vendorReply}</p>
            <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setEditing(true)}>
              Editar resposta
            </Button>
          </div>
        ) : editing || !review.vendorReply ? (
          <div className="space-y-2">
            <Textarea
              rows={2}
              aria-label="Responder avaliação"
              placeholder="Agradeça e comente publicamente (aparece no seu perfil)"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
            <Button size="sm" variant="default" disabled={reply.trim().length < 2} onClick={save}>
              Publicar resposta
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
