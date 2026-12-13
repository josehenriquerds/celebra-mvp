/**
 * Guests Service
 * Handles all guest-related API calls
 */

import { api } from '@/lib/api-client'
import type {
  Guest,
  CreateGuestDto,
  UpdateGuestDto,
  BulkInviteDto,
  PagedResponse,
  TimelineEntry,
} from '@/types/api'

export interface GetGuestsParams {
  eventId: string
  filter?: 'vip' | 'children' | 'pending' | 'confirmed' | 'no_phone'
  search?: string
  page?: number
  limit?: number
}

/** Formato retornado por GET /api/guests/:id (visão 360° do convidado) */
export interface GuestProfile {
  id: string
  eventId: string
  eventTitle: string
  contact: {
    id: string
    fullName: string
    phone: string | null
    email: string | null
    relation: string
    isVip: boolean
    notes: string | null
    restrictions: string
  }
  household: { id: string; label: string; size: number } | null
  inviteStatus: string
  rsvp: 'pendente' | 'sim' | 'nao' | 'talvez'
  seats: number
  children: number
  transportNeeded: boolean
  optOut: boolean
  engagementScore: {
    value: number
    tier: 'bronze' | 'prata' | 'ouro'
    updatedAt: string
  } | null
  seatAssignment: {
    table: { id: string; label: string; zone: string | null }
    seat: { id: string; index: number }
    locked: boolean
  } | null
  interactions: Array<{
    id: string
    channel: string
    kind: string
    occurredAt: string
    payload: unknown
  }>
  checkins: Array<{ id: string; atGate: string | null; timestamp: string }>
  gifts: Array<{ id: string; title: string; price: number | null; status: string }>
  consentLogs: Array<{
    id: string
    source: string
    action: string
    text: string
    createdAt: string
  }>
}

export interface GuestTimelineItem {
  id: string
  type: string
  source: 'timeline' | 'interaction' | 'checkin' | 'gift'
  title: string
  description?: string | null
  occurredAt: string
}

export const guestsService = {
  /**
   * Get all guests for an event
   */
  getGuests: ({ eventId, ...params }: GetGuestsParams) =>
    api.get<PagedResponse<Guest>>(`/events/${eventId}/guests`, { params }),

  /**
   * Get specific guest by ID
   */
  getGuest: (guestId: string) => api.get<GuestProfile>(`/guests/${guestId}`),

  /**
   * Create new guest
   */
  createGuest: (eventId: string, data: CreateGuestDto) =>
    api.post<Guest>(`/events/${eventId}/guests`, data),

  /**
   * Update guest
   */
  updateGuest: (guestId: string, data: UpdateGuestDto) =>
    api.patch<Guest>(`/guests/${guestId}`, data),

  /**
   * Delete guest
   */
  deleteGuest: (guestId: string) => api.delete<void>(`/guests/${guestId}`),

  /**
   * Bulk invite guests
   */
  bulkInvite: (eventId: string, data: BulkInviteDto) =>
    api.post<{ sent: number; failed: string[] }>(
      `/events/${eventId}/guests/bulk-invite`,
      data
    ),

  /**
   * Get guest timeline
   */
  getGuestTimeline: async (guestId: string) => {
    const data = await api.get<{ timeline: GuestTimelineItem[] }>(`/guests/${guestId}/timeline`)
    return data.timeline ?? []
  },
}
