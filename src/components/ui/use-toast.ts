'use client'

import { useCallback, useSyncExternalStore } from 'react'

export interface Toast {
  title: string
  description?: string
  variant?: 'default' | 'destructive'
}

export interface ToastItem extends Toast {
  id: number
}

const DURATION_MS = 4500
let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id)
  emit()
}

export function showToast(options: Toast) {
  const id = nextId++
  items = [...items.slice(-3), { ...options, id }]
  emit()
  if (typeof window !== 'undefined') {
    window.setTimeout(() => dismissToast(id), DURATION_MS)
  }
  return id
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const EMPTY: ToastItem[] = []

export function useToastItems() {
  return useSyncExternalStore(
    subscribe,
    () => items,
    () => EMPTY
  )
}

/** Hook compatível com a API anterior: `const { toast } = useToast()` */
export function useToast() {
  const toast = useCallback((options: Toast) => {
    showToast(options)
  }, [])
  return { toast }
}
