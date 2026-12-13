/**
 * Checkins Service
 * Handles all check-in related API calls
 */

import { api } from '@/lib/api-client'
import type { Checkin, CreateCheckinDto } from '@/types/api'

export interface CheckinGuest {
  id: string
  contact: { fullName: string; phone: string | null; isVip: boolean }
  rsvp: string
  checkin: { id: string; timestamp: string } | null
  table: { label: string } | null
}

export interface GetCheckinsResponse {
  guests: CheckinGuest[]
  stats: {
    total: number
    presentes: number
    ausentes: number
    percentPresentes: number
  }
}

export const checkinsService = {
  /**
   * Get all check-ins for an event
   */
  getCheckins: (eventId: string) =>
    api.get<GetCheckinsResponse>(`/events/${eventId}/checkins`),

  /**
   * Create check-in
   */
  createCheckin: (data: CreateCheckinDto) =>
    api.post<Checkin>('/checkins', data),
}
