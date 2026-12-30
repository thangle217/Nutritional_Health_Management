import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CircleAlert, Info, X } from 'lucide-react'
import { subscribeErrorToast, ToastContext, type ToastTone } from './toastContext'

interface ToastItem {
  id: number
  text: string
  tone: ToastTone
}

const MAX_TOASTS = 3
const DEDUPE_WINDOW_MS = 800
const ERROR_SELECTOR = '.form-error, .field-error'

function isHiddenOrToast(el: Element | null): boolean {
  if (!el) return true
  if (el.closest('.toast-region')) return true
  if (el.closest('[style*="display: none"]')) return true
  return false
}

function findErrorElement(node: Node): Element | null {
  if (node instanceof Element) {
    if (node.matches(ERROR_SELECTOR)) return node
    const directAncestor = node.closest(ERROR_SELECTOR)
    if (directAncestor) return directAncestor
    return node.querySelector(ERROR_SELECTOR)
  }
  return node.parentElement?.closest(ERROR_SELECTOR) ?? null
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const nextIdRef = useRef(1)
  const timersRef = useRef<Map<number, number>>(new Map())
  const recentRef = useRef<Map<string, number>>(new Map())

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts(prev => prev.filter(item => item.id !== id))
  }, [])

  const pushToast = useCallback((rawMessage: string, tone: ToastTone = 'info') => {
    const text = rawMessage.trim()
    if (!text) return
    const now = Date.now()
    const dedupeKey = `${tone}:${text}`
    const lastAt = recentRef.current.get(dedupeKey)
    if (lastAt !== undefined && now - lastAt < DEDUPE_WINDOW_MS) {
      return
    }
    recentRef.current.set(dedupeKey, now)

    const id = nextIdRef.current++
    const duration = tone === 'error' ? 6500 : 5000

    setToasts(prev => {
      const next = [...prev, { id, text, tone }]
      if (next.length > MAX_TOASTS) {
        const dropped = next.slice(0, next.length - MAX_TOASTS)
        for (const item of dropped) {
          const t = timersRef.current.get(item.id)
          if (t !== undefined) {
            window.clearTimeout(t)
            timersRef.current.delete(item.id)
          }
        }
        return next.slice(next.length - MAX_TOASTS)
      }
      return next
    })

    const timer = window.setTimeout(() => {
      timersRef.current.delete(id)
      setToasts(prev => prev.filter(item => item.id !== id))
    }, duration)
    timersRef.current.set(id, timer)
  }, [])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  useEffect(() => {
    return subscribeErrorToast(message => pushToast(message, 'error'))
  }, [pushToast])

  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof MutationObserver === 'undefined') return

    const observer = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          const el = findErrorElement(mutation.target)
          if (el && !isHiddenOrToast(el)) {
            const text = el.textContent?.trim() ?? ''
            if (text) {
              pushToast(text, 'error')
              break
            }
          }
        } else if (mutation.type === 'childList') {
          let emitted = false
          for (const added of mutation.addedNodes) {
            const el = findErrorElement(added)
            if (el && !isHiddenOrToast(el)) {
              const text = el.textContent?.trim() ?? ''
              if (text) {
                pushToast(text, 'error')
                emitted = true
                break
              }
            }
          }
          if (emitted) break
        }
      }
    })

    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [pushToast])

  return (
    <ToastContext.Provider value={pushToast}>
      <div ref={rootRef} className="contents">
        {children}
      </div>
      <div className="toast-region" aria-live="polite" aria-atomic="false">
        {toasts.map(item => (
          item.tone === 'error' ? (
            <div key={item.id} className="toast toast-error" role="status" data-toast-tone="error">
              <CircleAlert size={18} className="shrink-0 text-[#dc2626]" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words">
                {`Lỗi: ${item.text}`}
              </span>
              <button type="button" aria-label="Đóng thông báo" onClick={() => dismissToast(item.id)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div key={item.id} className="toast" role="status">
              <Info size={18} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words">{item.text}</span>
              <button type="button" aria-label="Đóng thông báo" onClick={() => dismissToast(item.id)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          )
        ))}
      </div>
    </ToastContext.Provider>
  )
}
