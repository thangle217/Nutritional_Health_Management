import { createContext, useContext } from 'react'

export const ToastContext = createContext<((message: string) => void) | null>(null)

export function useToast() {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast requires ToastProvider')
  return toast
}
