import { useState, type ReactNode } from 'react'

export function CatalogPhoto({ src, fallback, eager = false }: { src?: string; fallback: ReactNode; eager?: boolean }) {
  const [failed, setFailed] = useState<string>()
  if (!src || failed === src) return <>{fallback}</>
  return <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(src)} />
}
