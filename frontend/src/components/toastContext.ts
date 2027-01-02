import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'error'

export const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null)

type ErrorListener = (message: string) => void
const errorListeners = new Set<ErrorListener>()

export function subscribeErrorToast(listener: ErrorListener): () => void {
  errorListeners.add(listener)
  return () => {
    errorListeners.delete(listener)
  }
}

export function notifyErrorToast(message: string): void {
  const trimmed = message.trim()
  if (!trimmed) return
  for (const listener of errorListeners) {
    listener(trimmed)
  }
}

export function useToast() {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast requires ToastProvider')
  return toast
}
