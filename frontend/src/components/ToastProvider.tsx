import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Info, X } from 'lucide-react'
import { ToastContext } from './toastContext'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string } | null>(null)
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  return <ToastContext.Provider value={text => setToast({ text })}>
    {children}
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && <div className="toast" role="status"><Info size={20} aria-hidden="true" /><span>{toast.text}</span>
        <button type="button" aria-label="Đóng thông báo" onClick={() => setToast(null)}><X size={18} aria-hidden="true" /></button>
      </div>}
    </div>
  </ToastContext.Provider>
}
